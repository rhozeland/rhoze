// Client project workspace. Same tool language as the Creator Board: dotted paper,
// a rounded artboard, glass cards, and a black pill. Not an admin table.
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import GlassStage from "./glass-stage";
import LiquidBoard, { demoBoard } from "./liquid-board";
import TakeToRhozeOS from "./TakeToRhozeOS";
import DistributeButton from "./DistributeButton";
import RhozeosLink from "./RhozeosLink";
import { PendingApproval } from "./PendingApproval";
import { canDistribute, isPendingApproval } from "./workspace-gate";
import { DeliverablePanel, DepositGate, LiveMessages, MessageThread, NextCard, PayHistory, StatusPath, UpdateFeed } from "./portal-panels";
import "./liquid-board.css";
import "./portal.css";

export type Phase = { id: string; position: number; title: string; starts_on: string | null; due_on: string | null; status: string };
export type Mile = { id: string; phase_id: string | null; position: number; title: string; deliverable: string | null; due_on: string | null; status: string; approval_required: boolean };
export type Invoice = { id: string; kind: string; amount_cents: number; currency: string; status: string; due_on: string | null; public_url: string | null; milestone_id: string | null };
export type FileRow = { id: string; name: string | null; kind: string; audience: string };
export type UpdateRow = { id: string; body: string | null; audience: string; created_at: string };

const TABS = [
  ["overview", "Overview"],
  ["messages", "Messages"],
  ["board", "Board"],
  ["deliverables", "Deliverables"],
  ["files", "Files"],
  ["payments", "Pay"],
  ["updates", "Updates"],
] as const;

const statusWord: Record<string, string> = {
  done: "Done", approved: "Approved", in_progress: "In progress", submitted: "In review",
  planned: "Upcoming", upcoming: "Upcoming", changes_requested: "Changes", cancelled: "Cancelled",
  paid: "Paid", unpaid: "Due", draft: "Draft",
};

function fmt(d: string | null) {
  if (!d) return "Date open";
  const day = new Date(d + (d.length === 10 ? "T12:00:00" : ""));
  if (Number.isNaN(day.getTime())) return d;
  return day.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}

/** Preview layout so the tool can be reviewed before a brief exists. Dev only. */
export function previewModel() {
  const phases: Phase[] = [
    { id: "p1", position: 1, title: "Concept", starts_on: "2026-11-17", due_on: "2026-11-21", status: "done" },
    { id: "p2", position: 2, title: "Pre-production", starts_on: "2026-11-24", due_on: "2026-12-05", status: "in_progress" },
    { id: "p3", position: 3, title: "Production", starts_on: "2026-12-08", due_on: "2026-12-09", status: "upcoming" },
    { id: "p4", position: 4, title: "Edit and colour", starts_on: "2026-12-10", due_on: "2026-12-15", status: "upcoming" },
    { id: "p5", position: 5, title: "Delivery", starts_on: "2026-12-16", due_on: "2026-12-19", status: "upcoming" },
  ];
  const miles: Mile[] = phases.map((p, i) => ({
    id: `m${i}`, phase_id: p.id, position: i, title: p.title, deliverable: i === 2 ? "Shoot day" : p.title,
    due_on: p.due_on, status: i === 0 ? "approved" : i === 1 ? "in_progress" : "planned", approval_required: true,
  }));
  const invoices: Invoice[] = [
    { id: "inv1", kind: "deposit", amount_cents: 0, currency: "CAD", status: "unpaid", due_on: "2026-12-20", public_url: "https://squareup.com/pay", milestone_id: null },
    { id: "inv2", kind: "change_order", amount_cents: 0, currency: "CAD", status: "paid", due_on: "2026-12-01", public_url: "", milestone_id: null },
  ];
  const files: FileRow[] = [
    { id: "f1", name: "Shot list", kind: "reference", audience: "team_and_client" },
    { id: "f2", name: "Location still", kind: "deliverable", audience: "team_and_client" },
    { id: "f3", name: "Call sheet", kind: "reference", audience: "team_and_client" },
  ];
  const updates: UpdateRow[] = [
    { id: "u1", body: "Pre-production is the current phase. The shoot day is on the roadmap.", audience: "team_and_client", created_at: "2026-12-08T15:00:00.000Z" },
    { id: "u2", body: "Reference stills are in Files. This note stays with the team and the client.", audience: "team_and_client", created_at: "2026-12-06T15:00:00.000Z" },
  ];
  return { phases, miles, invoices, files, updates };
}

export default function ClientWorkspace({ project, preview = false }: { project: any; preview?: boolean }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>(() => {
    const wanted = typeof location !== "undefined" ? new URLSearchParams(location.search).get("tab") : "";
    const alias = wanted === "feed" ? "updates" : wanted;
    return (TABS.find(([id]) => id === alias)?.[0] ?? "overview");
  });
  const [depositOpen, setDepositOpen] = useState(() => typeof location !== "undefined" && new URLSearchParams(location.search).get("sheet") === "deposit");
  const [phases, setPhases] = useState<Phase[]>(preview ? previewModel().phases : []);
  const [miles, setMiles] = useState<Mile[]>(preview ? previewModel().miles : []);
  const [invoices, setInvoices] = useState<Invoice[]>(preview ? previewModel().invoices : []);
  const [files, setFiles] = useState<FileRow[]>(preview ? previewModel().files : []);
  const [updates, setUpdates] = useState<UpdateRow[]>(preview ? previewModel().updates : []);
  const sheetOpen = typeof location !== "undefined" && new URLSearchParams(location.search).get("sheet") === "backing";
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const status = project.client_status || "in_production";
  const pending = isPendingApproval(status);
  const distribute = canDistribute(status);
  const paid = ["deposit_paid", "in_production", "delivered", "complete", "active", "paused", "completed"].includes(status) || (preview && !pending);

  useEffect(() => {
    if (preview) return;
    const id = project.id;
    Promise.all([
      supabase.from("rz_phases" as never).select("id,position,title,starts_on,due_on,status").eq("release_id", id).order("position"),
      supabase.from("rz_milestones" as never).select("id,phase_id,position,title,deliverable,due_on,status,approval_required").eq("release_id", id).order("position"),
      supabase.from("rz_invoices" as never).select("id,kind,amount_cents,currency,status,due_on,public_url,milestone_id").eq("release_id", id),
      supabase.from("rz_files" as never).select("id,name,kind,audience").eq("release_id", id),
      supabase.from("rz_updates" as never).select("id,body,audience,created_at").eq("release_id", id).order("created_at", { ascending: false }),
    ]).then(([a, b, c, d, e]) => {
      if (a.data) setPhases(a.data as Phase[]);
      if (b.data) setMiles(b.data as Mile[]);
      if (c.data) setInvoices(c.data as Invoice[]);
      if (d.data) setFiles(d.data as FileRow[]);
      if (e.data) setUpdates(e.data as UpdateRow[]);
    });
  }, [project.id, preview]);

  // One card per phase. The matching milestone, when there is one, carries Approve and Change.
  const cards = phases.length
    ? phases.map((p) => {
        const mile = miles.find((m) => m.phase_id === p.id) || miles.find((m) => m.title === p.title) || null;
        return { id: p.id, title: p.title, due: p.due_on, status: mile?.status || p.status, mile };
      })
    : miles.map((m) => ({ id: m.id, title: m.title, due: m.due_on, status: m.status, mile: m }));
  const current = cards.find((c) => c.status === "in_progress") || cards.find((c) => c.status !== "approved" && c.status !== "done");
  const phaseIndex = current ? cards.findIndex((c) => c.id === current.id) + 1 : cards.length;
  const cardW = 248;
  const cardH = 332;
  const gap = 18;
  const cardTop = 76;
  const panelH = cardTop + cardH + 24;
  const trackW = Math.max(1100, 28 + cards.length * (cardW + gap));
  const plates = useMemo(() => cards.map((c, i) => ({
    id: c.id, kind: "shape" as const, shape: "card" as const,
    x: 20 + i * (cardW + gap), y: cardTop, w: cardW, h: cardH, radius: 26,
    refraction: c.status === "in_progress" ? 110 : 72,
    dispersion: 24, blur: 0,
  })), [cards]);

  const pay = async (invoice: Invoice) => {
    if (preview) { setErr("A Square invoice link appears here after the team sends it."); return; }
    setBusy(invoice.id);
    const { data, error } = await supabase.functions.invoke("square-client-pay-link", { body: { invoice_id: invoice.id } });
    setBusy("");
    const url = data?.public_url || invoice.public_url;
    if (error || !url) { setErr("The pay link is not ready yet. Ask Rhozeland to send the invoice."); return; }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const decide = async (mile: Mile, decision: "approved" | "changes_requested") => {
    if (preview) { setMiles((list) => list.map((m) => m.id === mile.id ? { ...m, status: decision === "approved" ? "approved" : "changes_requested" } : m)); return; }
    const { error } = await supabase.rpc("rz_decide" as never, { p_release: project.id, p_subject: "milestone", p_subject_id: mile.id, p_decision: decision, p_note: note } as never);
    if (error) { setErr("That approval did not save."); return; }
    setMiles((list) => list.map((m) => m.id === mile.id ? { ...m, status: decision === "approved" ? "approved" : "changes_requested" } : m));
    setNote("");
  };

  const post = async () => {
    const body = note.trim();
    if (!body) return;
    if (preview) { setUpdates((u) => [{ id: uid(), body, audience: "team_and_client", created_at: new Date().toISOString() }, ...u]); setNote(""); return; }
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) { setErr("Sign in to post an update."); return; }
    const { error } = await supabase.from("rz_updates" as never).insert({ release_id: project.id, author_id: user.user.id, body, audience: "team_and_client" } as never);
    if (error) { setErr("The update did not post."); return; }
    setUpdates((u) => [{ id: uid(), body, audience: "team_and_client", created_at: new Date().toISOString() }, ...u]);
    setNote("");
  };

  if (pending) {
    const answers = project.answers || {};
    return (
      <div className="rz-lab">
        <div className="rz-lab-page" style={{ paddingBottom: 48 }}>
          <PendingApproval
            brief={{
              title: project.title,
              making: answers.making || answers.description,
              creatorName: project.creator_name,
              visibility: answers.visibility,
              categories: answers.categories,
              timing: answers.timing,
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="rz-lab">
      <div className={`rz-lab-page${tab === "messages" ? " is-chat" : ""}`} style={{ paddingBottom: tab === "messages" ? 12 : 48 }}>
        <div className="rz-toolbar" role="tablist" aria-label="Workspace">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
          <i className="split" />
          <span className="readout" style={{ color: "#fff", padding: "0 12px", fontWeight: 500 }}>{project.title || "Project"}</span>
        </div>
        {err && <p role="alert" style={{ margin: 0 }}>{err}</p>}
        <RhozeosLink preview={preview && distribute ? "linked" : preview ? "none" : undefined} />
        {distribute && (
          <article className="rz-next" style={{ width: "min(1100px, calc(100vw - 32px))", marginBottom: 14 }}>
            <div>
              <p>Next</p>
              <h2>Distribute</h2>
            </div>
            <DistributeButton project={project} preview={preview} />
          </article>
        )}
        {tab === "overview" && (
          <div className="rz-overview">
            <StatusPath status={status} />
            {!distribute && <NextCard status={status} onAct={() => { if (status === "accepted") setDepositOpen(true); }} />}
          </div>
        )}
        {tab === "overview" && (
          <div className="rz-artboard rz-road" style={{ width: "min(1100px, calc(100vw - 32px))", height: panelH }}>
            <div className="rz-road-scroll">
              <div className="rz-road-track" style={{ width: trackW, height: panelH }}>
                {/* The dune painting covers the whole panel, including the space under the cards. */}
                <GlassStage width={trackW} height={panelH} mode="live" playing plates={plates} />
                {cards.map((c, i) => {
                  const approved = c.status === "approved" || c.status === "done";
                  return (
                  <article key={c.id} className={`rz-road-card${c.status === "in_progress" ? " is-now" : ""}`} style={{ left: 20 + i * (cardW + gap), top: cardTop, width: cardW, height: cardH }}>
                    <div className="rz-road-scrim">
                      <p className="rz-road-kicker">Phase {i + 1}</p>
                      <h3>{c.title}</h3>
                      <p className="rz-road-date">{fmt(c.due)}</p>
                      <p className="rz-road-state">{statusWord[c.status] || "Upcoming"}</p>
                      {approved ? <span className="rz-road-chip">Approved</span> : (
                        <div className="rz-road-actions">
                          <button type="button" disabled={!c.mile} onClick={() => c.mile && decide(c.mile, "approved")}>Approve</button>
                          <button type="button" className="quiet" disabled={!c.mile} onClick={() => c.mile && decide(c.mile, "changes_requested")}>Change</button>
                        </div>
                      )}
                    </div>
                  </article>
                  );
                })}
              </div>
            </div>
            <div className="rz-road-head">
              <b>Roadmap</b>
              <span>{cards.length ? `Phase ${phaseIndex} of ${cards.length}` : "No phases yet"}{current ? ` · ${current.title}` : ""}</span>
            </div>
            {cards.length === 0 && <p className="rz-status">The roadmap appears here when Rhozeland publishes the plan.</p>}
          </div>
        )}
        {tab === "overview" && paid && !distribute && <TakeToRhozeOS project={project} startOpen={sheetOpen} asCard />}
        {tab === "messages" && (preview ? <MessageThread /> : <LiveMessages releaseId={project.id} />)}
        {tab === "deliverables" && (preview ? <DeliverablePanel /> : <p>Deliverables appear here when Rhozeland posts them.</p>)}
        {tab === "updates" && (preview ? <UpdateFeed /> : <p>Updates from Rhozeland appear here.</p>)}
        {tab === "payments" && (preview ? <PayHistory onDeposit={() => setDepositOpen(true)} /> : (
          <section className="rz-thread" aria-label="Payments">
            {invoices.length === 0 && <p>No invoices yet.</p>}
            {invoices.map((inv) => (
              <article key={inv.id} className="rz-pay-row">
                <b style={{ fontWeight: 500 }}>{inv.kind === "deposit" ? "Deposit" : inv.kind === "balance" ? "Final balance" : "Milestone"}</b>
                <span>{statusWord[inv.status] || inv.status}</span>
                {inv.status !== "paid" && <button type="button" className="rz-pill" disabled={busy === inv.id} onClick={() => pay(inv)}>{busy === inv.id ? "Opening" : "Pay"}</button>}
              </article>
            ))}
          </section>
        ))}
        {tab === "board" && <div style={{ width: "min(1100px, 100%)" }}><LiquidBoard releaseId={preview ? undefined : project.id} seed={preview ? demoBoard() : undefined} shapeOpen={preview} /></div>}
        {tab === "files" && (
          <section style={{ width: "min(1100px, 100%)" }}>
            {files.length === 0 && <p>No files yet. References and finals land here.</p>}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
              {files.map((f, i) => (
                <figure key={f.id} className="rz-file">
                  <i style={{ background: ["#7CD5F0", "#F78D11", "#F24CAE", "#70CDA9"][i % 4] }} />
                  <figcaption>{f.name || "File"}</figcaption>
                  <small>{f.kind}</small>
                </figure>
              ))}
            </div>
          </section>
        )}
        <DepositGate open={depositOpen} onClose={() => setDepositOpen(false)} />
      </div>
    </div>
  );
}

const uid = () => Math.random().toString(36).slice(2);
