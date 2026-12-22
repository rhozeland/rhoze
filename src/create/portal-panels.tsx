// Extra workspace panels: the status path, messages, deliverables, pay history, and the deposit gate.
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEMO_DELIVERABLE, DEMO_MESSAGES, DEMO_NOTES, DEMO_PAY, PIPELINE, nextAction, statusIndex, statusLabel } from "./portal-model";

export function StatusPath({ status, children }: { status: string; children?: ReactNode }) {
  const at = statusIndex(status);
  return (
    <section className="rz-status-timeline" aria-label="Project timeline">
      <ol className="rz-status-rail" aria-label="Project status">
        {PIPELINE.map(([id, label], i) => (
          <li key={id} className={i === at ? "on" : i < at ? "done" : ""} aria-current={i === at ? "step" : undefined}>
            <span className="rz-status-tick" aria-hidden="true">{i < at ? "✓" : ""}</span>
            <span>{label}</span>
            <span className="rz-status-sr">{i < at ? " — Completed" : i === at ? " — Current stage" : " — Upcoming"}</span>
          </li>
        ))}
      </ol>
      <div className="rz-status-content">
      <div className="rz-status-summary">
        <p className="rz-status-code">Current stage · {String(at + 1).padStart(2, "0")} / {String(PIPELINE.length).padStart(2, "0")}</p>
        <h2>{statusLabel(status)}</h2>
        <div className="rz-status-up-next">
          <span>{at < PIPELINE.length - 1 ? "Up next" : "Final stage"}</span>
          <p>{PIPELINE[at + 1]?.[1] || "Complete"}</p>
        </div>
      </div>
      {children}
      </div>
    </section>
  );
}

export function NextCard({ status, onAct }: { status: string; onAct?: () => void }) {
  const label = nextAction(status, status === "delivered");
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

export function LiveMessages({ releaseId }: { releaseId: string }) {
  const [rows, setRows] = useState<{ id: string; body: string; mine: boolean; time: string }[]>([]);
  const [text, setText] = useState("");
  const [me, setMe] = useState("");
  useEffect(() => {
    let on = true;
    const bag: { channel: ReturnType<typeof supabase.channel> | null } = { channel: null };
    supabase.auth.getUser().then(({ data }) => {
      const uid = data.user?.id || "";
      if (on) setMe(uid);
      const db = supabase as any;
      db.from("rz_messages").select("id,body,author_id,created_at,read_at").eq("release_id", releaseId).order("created_at").then(({ data: list }: { data: any[] | null }) => {
        if (!on) return;
        setRows((list || []).map((row) => ({ id: row.id, body: row.body, mine: row.author_id === uid, time: new Date(row.created_at).toLocaleString() })));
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
    await (supabase as any).from("rz_messages").insert({ release_id: releaseId, author_id: me, body });
  };
  return (
    <section className="rz-chat" aria-label="Messages">
      <header className="rz-chat-head">
        <span className="rz-avatars" aria-hidden="true"><i>R</i><i>You</i></span>
        <div><b>Night Drive</b><small>Rhozeland</small></div>
      </header>
      <div className="rz-chat-log">
        {rows.length === 0 && <p>Messages with Rhozeland appear here.</p>}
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

export function DeliverablePanel() {
  const [note, setNote] = useState(DEMO_DELIVERABLE.comments[0].body);
  const [state, setState] = useState("In review");
  return (
    <section className="rz-deliver">
      <h2 style={{ margin: 0, fontWeight: 500 }}>{DEMO_DELIVERABLE.title}</h2>
      <div className="rz-player">
        <img src={DEMO_DELIVERABLE.image} alt="" />
        <button type="button" className="rz-pill">Play</button>
      </div>
      <div className="rz-versions">{DEMO_DELIVERABLE.versions.map((v) => <span key={v}>{v}</span>)}</div>
      <p className="rz-comment"><b>{DEMO_DELIVERABLE.comments[0].at}</b> {note}</p>
      <label>Ask for a change<textarea value={note} onChange={(e) => setNote(e.target.value)} /></label>
      <div style={{ display: "flex", gap: 8 }}>
        <button type="button" className="rz-pill" onClick={() => setState("Approved")}>Approve</button>
        <button type="button" className="rz-pill rz-pill--glass" onClick={() => setState("Changes asked")}>Request changes</button>
        <span>{state}</span>
      </div>
    </section>
  );
}

export function PayHistory({ onDeposit }: { onDeposit: () => void }) {
  return (
    <section className="rz-paylist" aria-label="Payments">
      {DEMO_PAY.map((row) => (
        <article key={row.id} className="rz-invoice">
          <div><b>{row.label}</b><div>{row.kind}</div></div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "flex-end" }}>
            <b>{row.amount}</b>
            <span className={`rz-chip ${row.status === "Paid" ? "paid" : row.status === "Due" ? "due" : ""}`}>{row.status}</span>
            {row.receipt && <span>{row.receipt}</span>}
          </div>
          {row.id === "dep" && <button type="button" className="rz-pill" onClick={onDeposit}>Pay deposit to start</button>}
        </article>
      ))}
      <article className="rz-invoice">
        <div><b>Points credit</b><div>Off the next invoice</div></div>
        <b>CAD 50</b>
        <span className="rz-chip">Ready</span>
      </article>
    </section>
  );
}

export function UpdateFeed() {
  return (
    <section className="rz-thread" aria-label="Updates">
      {DEMO_NOTES.map((n) => (
        <article key={n.id} className="rz-note">
          {n.media && <img src={n.media} alt="" />}
          <p style={{ margin: 0 }}>{n.body}</p>
          <small>{n.time}</small>
        </article>
      ))}
    </section>
  );
}

export function DepositGate({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  if (!open) return null;
  return (
    <div className="rz-deposit" role="presentation" onClick={onClose}>
      <form role="dialog" aria-labelledby="rz-deposit-title" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); setBusy(true); }}>
        <div className="rz-grab" />
        <p>Rhozeland</p>
        <h2 id="rz-deposit-title">Pay deposit to start</h2>
        <strong>CAD 2,500</strong>
        <p>The full deposit. The project starts when Square confirms it.</p>
        <button className="rz-pill" type="submit" disabled={busy}>{busy ? "Opening Square" : "Pay with card"}</button>
        <button type="button" className="rz-pill rz-pill--glass" onClick={onClose}>Close</button>
      </form>
    </div>
  );
}

export function statusWordSafe(status: string) {
  return statusLabel(status);
}
