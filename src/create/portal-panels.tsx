// Extra workspace panels: the status path, messages, deliverables, pay history, and the deposit gate.
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEMO_DELIVERABLE, DEMO_MESSAGES, DEMO_NOTES, DEMO_PAY, PIPELINE, nextAction, statusIndex, statusLabel } from "./portal-model";

export function StatusPath({ status }: { status: string }) {
  const at = statusIndex(status);
  return (
    <ol className="rz-steps" aria-label="Project status">
      {PIPELINE.map(([id, label], i) => (
        <li key={id} className={i === at ? "on" : i < at ? "done" : ""}>{label}</li>
      ))}
    </ol>
  );
}

export function NextLine({ status }: { status: string }) {
  return <p style={{ margin: 0, fontWeight: 500 }}>Next: {nextAction(status, status === "delivered")}</p>;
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
    <section className="rz-thread" aria-label="Messages">
      {rows.length === 0 && <p>Messages with Rhozeland appear here.</p>}
      {rows.map((m) => <article key={m.id} className={`rz-bubble${m.mine ? " mine" : ""}`}><p style={{ margin: 0 }}>{m.body}</p><small>{m.time}</small></article>)}
      <form onSubmit={send}><label>Message<input value={text} onChange={(e) => setText(e.target.value)} /></label><button className="rz-pill" type="submit">Send</button></form>
    </section>
  );
}

export function MessageThread() {
  const [text, setText] = useState("");
  const [rows, setRows] = useState(DEMO_MESSAGES);
  return (
    <section className="rz-thread" aria-label="Messages">
      {rows.map((m) => (
        <article key={m.id} className={`rz-bubble${m.mine ? " mine" : ""}`}>
          <p style={{ margin: 0 }}>{m.body}</p>
          {m.file && <small>{m.file}</small>}
          <small>{m.time}{m.read ? " · Read" : ""}</small>
        </article>
      ))}
      <form onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; setRows((list) => [...list, { id: String(list.length), mine: true, body: text.trim(), time: "Now", read: false }]); setText(""); }}>
        <label>Message<input value={text} onChange={(e) => setText(e.target.value)} /></label>
        <button className="rz-pill" type="submit">Send</button>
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
    <section className="rz-thread" aria-label="Payments">
      <p style={{ margin: 0 }}>The deposit is the full amount up front. Later payments and the final balance stay on this list, with receipts.</p>
      {DEMO_PAY.map((row) => (
        <article key={row.id} className="rz-pay-row">
          <b style={{ fontWeight: 500 }}>{row.label}</b>
          <span>{row.kind}</span>
          <span>{row.amount} · {row.status}</span>
          {row.id === "dep" && row.status === "Due" && <button type="button" className="rz-pill" onClick={onDeposit}>Pay deposit to start</button>}
          {row.receipt && <span>{row.receipt}</span>}
        </article>
      ))}
      <article className="rz-pay-row">
        <b style={{ fontWeight: 500 }}>Points credit</b>
        <span>CAD 50 off the next invoice, when you choose to spend points.</span>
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
        <h2 id="rz-deposit-title">Pay deposit to start</h2>
        <p>This is the full deposit Rhozeland set. The project starts when Square confirms the payment.</p>
        <strong>CAD 2,500</strong>
        <button className="rz-pill" type="submit" disabled={busy}>{busy ? "Opening Square" : "Pay deposit to start"}</button>
        <button type="button" className="rz-pill rz-pill--glass" onClick={onClose}>Close</button>
      </form>
    </div>
  );
}

export function statusWordSafe(status: string) {
  return statusLabel(status);
}
