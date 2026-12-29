// Extra workspace panels: the status path, messages, deliverables, pay history, and the deposit gate.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEMO_DELIVERABLE, DEMO_MESSAGES, DEMO_NOTES, DEMO_PAY, PIPELINE, clientUpNext, nextAction, statusIndex, statusLabel } from "./portal-model";

export function StatusPath({ status, children, compact = false }: { status: string; children?: ReactNode; compact?: boolean }) {
  const at = statusIndex(status);
  const [open, setOpen] = useState(false);
  const showRail = !compact || open;
  return (
    <section className={`rz-status-timeline${compact ? " is-compact" : ""}`} aria-label="Project timeline">
      {compact && (
        <div className="rz-stage-now">
          <p>Step {at + 1} of {PIPELINE.length}</p>
          <button type="button" className="rz-file-link" onClick={() => setOpen((v) => !v)}>{open ? "Hide stages" : "View all stages"}</button>
        </div>
      )}
      {showRail && (
      <ol className="rz-status-rail" aria-label="Project status">
        {PIPELINE.map(([id, label], i) => (
          <li key={id} className={i === at ? "on" : i < at ? "done" : ""} aria-current={i === at ? "step" : undefined}>
            <span className="rz-status-tick" aria-hidden="true">{i < at ? "✓" : ""}</span>
            <span>{label}</span>
            <span className="rz-status-sr">{i < at ? ", completed" : i === at ? ", current stage" : ", upcoming"}</span>
          </li>
        ))}
      </ol>
      )}
      <div className="rz-status-content">
      {!compact && (
      <div className="rz-status-summary">
        <p className="rz-status-code">Current stage · {String(at + 1).padStart(2, "0")} / {String(PIPELINE.length).padStart(2, "0")}</p>
        <h2>{statusLabel(status)}</h2>
        <div className="rz-status-up-next">
          {/* The next line is the client's action, not the next internal status name. */}
          <span>{at < PIPELINE.length - 1 ? "Next" : "Final stage"}</span>
          <p>{clientUpNext(status)}</p>
        </div>
      </div>
      )}
      {children}
      </div>
    </section>
  );
}

export function NextCard({ status, onAct }: { status: string; onAct?: () => void }) {
  const label = nextAction(status, status === "delivered");
  // Paid and in-production rooms do not ask the client to approve the plan again.
  if (label === "Open workspace" || label === "Waiting on Rhozeland" || label === "Waiting for approval") return null;
  return (
    <article className="rz-next">
      <div>
        <p>Next</p>
        <h2>{label}</h2>
      </div>
      <button type="button" className="rz-pill" onClick={onAct}>{label}</button>
    </article>
  );
}

export function LiveMessages({ releaseId, title }: { releaseId: string; title?: string }) {
  const [rows, setRows] = useState<{ id: string; body: string; mine: boolean; time: string }[]>([]);
  const [text, setText] = useState("");
  const [me, setMe] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let on = true;
    const bag: { channel: ReturnType<typeof supabase.channel> | null } = { channel: null };
    supabase.auth.getUser().then(({ data }) => {
      const uid = data.user?.id || "";
      if (on) setMe(uid);
      if (!uid) { if (on) setLoading(false); return; }
      const db = supabase as any;
      db.from("rz_messages").select("id,body,author_id,created_at,read_at").eq("release_id", releaseId).order("created_at").then(({ data: list }: { data: any[] | null }) => {
        if (!on) return;
        setRows((list || []).map((row) => ({ id: row.id, body: row.body, mine: row.author_id === uid, time: new Date(row.created_at).toLocaleString() })));
        setLoading(false);
      });
      bag.channel = supabase.channel(`rz-messages-${releaseId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "rz_messages", filter: `release_id=eq.${releaseId}` }, (payload) => {
        const row = payload.new as { id: string; body: string; author_id: string; created_at: string };
        setRows((list) => list.some((item) => item.id === row.id) ? list : [...list, { id: row.id, body: row.body, mine: row.author_id === uid, time: "Now" }]);
      }).subscribe();
    });
    return () => { on = false; if (bag.channel) supabase.removeChannel(bag.channel); };
  }, [releaseId]);
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const body = text.trim();
    if (!body || !me) return;
    setText("");
    const inserted = await (supabase as any).from("rz_messages").insert({ release_id: releaseId, author_id: me, body }).select("id").maybeSingle();
    // In-app notify is a database trigger. Email is best-effort and must not block the chat.
    supabase.functions.invoke("notify-workspace-message", { body: { release_id: releaseId, message_id: inserted.data?.id } }).catch(() => null);
  };
  return (
    <section className="rz-chat" aria-label="Messages">
      <header className="rz-chat-head">
        <span className="rz-avatars" aria-hidden="true"><i>R</i><i>You</i></span>
        <div><b>{title || "Project"}</b><small>Rhozeland</small></div>
      </header>
      <div className="rz-chat-log">
        {loading && <p className="rz-chat-empty">Loading messages.</p>}
        {!loading && rows.length === 0 && <p className="rz-chat-empty">No messages yet. Write to Rhozeland below.</p>}
        {rows.map((m) => (
          <article key={m.id} className={`rz-bubble${m.mine ? " mine" : ""}`}>
            <i aria-hidden="true">{m.mine ? "A" : "R"}</i>
            <div className="txt"><strong>{m.mine ? "You" : "Rhozeland"}</strong><p>{m.body}</p><small>{m.time}</small></div>
          </article>
        ))}
      </div>
      <form className="rz-composer" onSubmit={send}>
        <button type="button" className="quiet" aria-label="Attach"><svg viewBox="0 0 24 24"><path d="m21 12-8.5 8.5a5 5 0 0 1-7-7L13 6a3.5 3.5 0 0 1 5 5l-7.5 7.5a2 2 0 0 1-3-3L15 8"/></svg></button>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message Rhozeland" aria-label="Message" />
        <button type="submit" aria-label="Send"><svg viewBox="0 0 24 24"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
      </form>
    </section>
  );
}

export function MessageThread() {
  const [text, setText] = useState("");
  const [rows, setRows] = useState(DEMO_MESSAGES);
  return (
    <section className="rz-chat" aria-label="Messages">
      <header className="rz-chat-head">
        <span className="rz-avatars" aria-hidden="true"><i>R</i><i>A</i></span>
        <div><b>Night Drive</b><small>Rhozeland and Ada</small></div>
      </header>
      <div className="rz-chat-log">
        {rows.map((m) => "day" in m && m.day ? <p key={m.id} className="rz-day">{m.day}</p> : (
          <article key={m.id} className={`rz-bubble${"mine" in m && m.mine ? " mine" : ""}`}>
            <i aria-hidden="true">{"mine" in m && m.mine ? "A" : "R"}</i>
            <div className="txt">
              <strong>{"name" in m ? m.name : "Rhozeland"}</strong>
              {"body" in m && <p>{m.body}</p>}
              {"file" in m && m.file && (
                <span className="rz-filechip">{"thumb" in m && m.thumb && <img src={m.thumb} alt="" />}<span>{m.file}</span></span>
              )}
              {"time" in m && <small>{m.time}{"read" in m && m.read ? " · Read" : ""}</small>}
            </div>
          </article>
        ))}
      </div>
      <form className="rz-composer" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; setRows((list) => [...list, { id: String(list.length), mine: true, name: "Ada", body: text.trim(), time: "Now", read: false }]); setText(""); }}>
        <button type="button" className="quiet" aria-label="Attach"><svg viewBox="0 0 24 24"><path d="m21 12-8.5 8.5a5 5 0 0 1-7-7L13 6a3.5 3.5 0 0 1 5 5l-7.5 7.5a2 2 0 0 1-3-3L15 8"/></svg></button>
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Message Rhozeland" aria-label="Message" />
        <button type="submit" aria-label="Send"><svg viewBox="0 0 24 24"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></button>
      </form>
    </section>
  );
}

type LiveDeliverable = { id: string; title: string; kind: string; status: string };

/** Stored status words become the labels a person can read. */
export function readableStatus(status: string) {
  const words: Record<string, string> = {
    in_review: "In review",
    in_progress: "In progress",
    changes_requested: "Changes requested",
    upcoming: "Upcoming",
    approved: "Approved",
    done: "Done",
    paid: "Paid",
    unpaid: "Due",
  };
  return words[status] || status.replace(/_/g, " ");
}

/** Live deliverables. The client approves or asks for a change. */
export function LiveDeliverables({ releaseId }: { releaseId: string }) {
  const [rows, setRows] = useState<LiveDeliverable[]>([]);
  // Notes stay on the selected deliverable, so switching rows cannot send the wrong comment.
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(true);
  const load = () => {
    (supabase as any).from("rz_deliverables").select("id,title,kind,status").eq("release_id", releaseId).order("created_at", { ascending: false }).then(({ data }: { data: LiveDeliverable[] | null }) => {
      setRows(data || []);
      setLoading(false);
    });
  };
  useEffect(() => { load(); }, [releaseId]);
  const decide = async (id: string, decision: "approved" | "changes_requested") => {
    const { error } = await supabase.rpc("rz_decide" as never, { p_release: releaseId, p_subject: "deliverable", p_subject_id: id, p_decision: decision, p_note: notes[id] || "" } as never);
    if (error) { setErr("That decision did not save."); return; }
    setNotes((bag) => ({ ...bag, [id]: "" }));
    setAsking(null);
    load();
  };
  return (
    <section className="rz-deliver" aria-label="Deliverables">
      <h2>Deliverables</h2>
      {loading && <div className="rz-skel-card" aria-label="Loading deliverables"><p>Loading deliverables.</p></div>}
      {!loading && rows.length === 0 && (
        <div className="rz-empty">
          <h2>No deliverables yet</h2>
          <p>When Rhozeland posts a cut, you can approve it or ask for a change here.</p>
        </div>
      )}
      {err && <p className="rz-banner" role="alert">{err}</p>}
      {rows.map((row) => (
        <article key={row.id} className="rz-note">
          <h2>{row.title}</h2>
          <p className="rz-deliver-meta"><span>{row.kind}</span><span className="rz-chip">{readableStatus(row.status)}</span></p>
          {row.status !== "approved" && (
            <>
              {asking === row.id && (
                <label>Comment<textarea value={notes[row.id] || ""} onChange={(e) => setNotes((bag) => ({ ...bag, [row.id]: e.target.value }))} /></label>
              )}
              <div className="rz-note-actions">
                <button type="button" className="rz-pill" onClick={() => decide(row.id, "approved")}>Approve {row.title}</button>
                {asking === row.id ? (
                  <button type="button" className="rz-pill rz-pill--glass" onClick={() => decide(row.id, "changes_requested")}>Send feedback</button>
                ) : (
                  <button type="button" className="rz-pill rz-pill--glass" onClick={() => setAsking(row.id)}>Request changes</button>
                )}
              </div>
            </>
          )}
        </article>
      ))}
    </section>
  );
}

export function DeliverablePanel({ empty = false }: { empty?: boolean }) {
  const versions = DEMO_DELIVERABLE.versions;
  const [selected, setSelected] = useState(versions[0]);
  // Unsent feedback stays with the version it was typed on.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState(false);
  const [state, setState] = useState("In review");
  const comment = DEMO_DELIVERABLE.comments.find((row) => row.version === selected) || DEMO_DELIVERABLE.comments[0];
  return (
    <section className="rz-deliver" aria-label="Deliverables">
      {/* Same heading rhythm as Files, Pay, and Updates. */}
      <h2>Deliverables</h2>
      {empty ? (
        <div className="rz-empty">
          <h2>No deliverables yet</h2>
          <p>When Rhozeland posts a cut, you can approve it or ask for a change here.</p>
        </div>
      ) : (
      <article className="rz-note">
        <div className="rz-deliver-head">
          <h2>{DEMO_DELIVERABLE.title}</h2>
          <span className="rz-chip">{state}</span>
        </div>
        <div className="rz-player">
          <img src={DEMO_DELIVERABLE.image} alt="" />
          <button type="button" className="rz-pill">Play</button>
        </div>
        <div className="rz-versions">
          {versions.map((v) => (
            <button key={v} type="button" className={selected === v ? "is-on" : ""} aria-pressed={selected === v} onClick={() => { setSelected(v); setAsking(Boolean(drafts[v])); }}>{v}</button>
          ))}
        </div>
        <p className="rz-comment">
          <button type="button" className="rz-file-link" onClick={() => { const frame = document.querySelector(".rz-player img"); if (frame) frame.scrollIntoView({ block: "center" }); }}>{comment.at}</button>
          {" "}{comment.body}
        </p>
        {(asking || drafts[selected]) && (
          <label>Comment<textarea value={drafts[selected] || ""} onChange={(e) => setDrafts((bag) => ({ ...bag, [selected]: e.target.value }))} /></label>
        )}
        <div className="rz-note-actions">
          <button type="button" className="rz-pill" onClick={() => setState("Approved")}>Approve {selected.split(" · ")[0].toLowerCase()}</button>
          {asking || drafts[selected] ? (
            <button type="button" className="rz-pill rz-pill--glass" onClick={() => { setState("Changes asked"); setAsking(false); setDrafts((bag) => ({ ...bag, [selected]: "" })); }}>Send feedback</button>
          ) : (
            <button type="button" className="rz-pill rz-pill--glass" onClick={() => setAsking(true)}>Request changes</button>
          )}
        </div>
      </article>
      )}
    </section>
  );
}

export function PayHistory({ onDeposit, empty = false }: { onDeposit: () => void; empty?: boolean }) {
  return (
    <section className="rz-paylist" aria-label="Payments">
      {/* Heading lines Pay up with Files and Updates. */}
      <h2>Pay</h2>
      {empty && (
        <div className="rz-empty">
          <h2>No invoices yet</h2>
          <p>When Rhozeland sends the proposal, the full CAD amount and the Square pay link show here.</p>
        </div>
      )}
      {!empty && DEMO_PAY.map((row) => (
        <article key={row.id} className="rz-invoice">
          <div><b>{row.label}</b><div>{row.kind}</div></div>
          <div className="rz-invoice-meta">
            <b>{row.amount}</b>
            <span className={`rz-chip ${row.status === "Paid" ? "paid" : row.status === "Due" ? "due" : ""}`}>{row.status}</span>
            {row.receipt && <span>{row.receipt}</span>}
          </div>
          {row.id === "dep" && <button type="button" className="rz-pill" onClick={onDeposit}>Pay in full to start</button>}
        </article>
      ))}
      {!empty && <article className="rz-invoice">
        <div><b>Points credit</b><div>Off the next invoice</div></div>
        <div className="rz-invoice-meta"><b>CAD 50</b><span className="rz-chip">Ready</span></div>
      </article>}
    </section>
  );
}

export function UpdateFeed({ rows }: { rows?: { id: string; body: string | null; created_at: string }[] }) {
  const list = rows ?? DEMO_NOTES.map((n) => ({ id: n.id, body: n.body, created_at: n.time }));
  return (
    <section className="rz-thread" aria-label="Updates">
      {/* A heading keeps the updates tab from looking like two loose notes. */}
      <h2>Updates</h2>
      {list.length === 0 && (
        <div className="rz-empty">
          <h2>No updates yet</h2>
          <p>Notes from Rhozeland land here as the project moves.</p>
        </div>
      )}
      {list.map((n) => (
        <article key={n.id} className="rz-note">
          {/* Body size matches the rest of Overview. The time stays visible under the note. */}
          <p>{n.body}</p>
          <small>{n.created_at}</small>
        </article>
      ))}
    </section>
  );
}

export function DepositGate({ open, onClose, amount, project, onPay }: { open: boolean; onClose: () => void; amount?: string; project?: string; onPay?: () => void }) {
  const [busy, setBusy] = useState(false);
  if (!open) return null;
  return (
    <div className="rz-deposit" role="presentation" onClick={onClose}>
      <form role="dialog" aria-labelledby="rz-deposit-title" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); setBusy(true); onPay?.(); }}>
        <div className="rz-grab" />
        <p>Rhozeland</p>
        <h2 id="rz-deposit-title">Pay in full to start</h2>
        {/* The project name tells the client which invoice this sheet belongs to. */}
        {project && <p className="rz-deposit-project">{project}</p>}
        <strong>{amount || "CAD"}</strong>
        <p>Pay the full project price in CAD. Rhozeland starts the work after this payment.</p>
        <p>Payment is handled securely by Square.</p>
        <button className="rz-pill" type="submit" disabled={busy}>{busy ? "Opening Square" : "Pay with card"}</button>
        <button type="button" className="rz-pill rz-pill--glass" onClick={onClose}>Close</button>
      </form>
    </div>
  );
}

export function statusWordSafe(status: string) {
  return statusLabel(status);
}
