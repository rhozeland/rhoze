// Client project workspace. Same tool language as the Creator Board: the shared mesh,
// a rounded artboard, glass cards, and a black pill. Not an admin table.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import LiquidBoard, { demoBoard } from "./liquid-board";
import TakeToRhozeOS from "./TakeToRhozeOS";
import DistributeButton from "./DistributeButton";
import RhozeosLink from "./RhozeosLink";
import { PendingApproval } from "./PendingApproval";
import { canDistribute, isPendingApproval } from "./workspace-gate";
import { DeliverablePanel, DepositGate, LiveDeliverables, LiveMessages, MessageThread, NextCard, PayHistory, StatusPath, UpdateFeed } from "./portal-panels";
import ProjectBooking from "./ProjectBooking";
import { driveRequest, fileMark, formatCad, invoiceCopy, invoiceLabel } from "./client-access";
import { proposalIncludes, proposalTimeline } from "./portal-model";
import "./liquid-board.css";
import "./portal.css";

export type Phase = { id: string; position: number; title: string; starts_on: string | null; due_on: string | null; status: string };
export type Mile = { id: string; phase_id: string | null; position: number; title: string; deliverable: string | null; due_on: string | null; status: string; approval_required: boolean };
export type Invoice = { id: string; kind: string; amount_cents: number; currency: string; status: string; due_on: string | null; public_url: string | null; milestone_id: string | null };
export type FileRow = { id: string; name: string | null; kind: string; audience: string; storage_path?: string | null; web_view_link?: string | null };
export type UpdateRow = { id: string; body: string | null; audience: string; created_at: string };

// Six tabs. Updates sit on Overview. Deliverables sit with Files.
const TABS = [
  ["overview", "Overview"],
  ["messages", "Messages"],
  ["files", "Files"],
  ["payments", "Pay"],
  ["calls", "Calls"],
  ["board", "Board"],
] as const;

const TAB_ALIAS: Record<string, (typeof TABS)[number][0]> = {
  feed: "overview",
  updates: "overview",
  deliverables: "files",
};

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
    { id: "p2", position: 2, title: "Pre-production", starts_on: "2026-11-24", due_on: "2026-12-05", status: "done" },
    { id: "p3", position: 3, title: "Production", starts_on: "2026-12-08", due_on: "2026-12-09", status: "in_progress" },
    { id: "p4", position: 4, title: "Edit and colour", starts_on: "2026-12-10", due_on: "2026-12-15", status: "upcoming" },
    { id: "p5", position: 5, title: "Delivery", starts_on: "2026-12-16", due_on: "2026-12-19", status: "upcoming" },
  ];
  const miles: Mile[] = phases.map((p, i) => ({
    id: `m${i}`, phase_id: p.id, position: i, title: p.title, deliverable: i === 2 ? "Shoot day" : p.title,
    due_on: p.due_on, status: i < 2 ? "approved" : i === 2 ? "in_progress" : "planned", approval_required: true,
  }));
  const invoices: Invoice[] = [
    { id: "inv1", kind: "full_upfront", amount_cents: 250000, currency: "CAD", status: "unpaid", due_on: "2026-12-20", public_url: "https://squareup.com/pay", milestone_id: null },
    { id: "inv2", kind: "change_order", amount_cents: 0, currency: "CAD", status: "paid", due_on: "2026-12-01", public_url: "", milestone_id: null },
  ];
  const files: FileRow[] = [
    { id: "f1", name: "Shot list", kind: "reference", audience: "team_and_client" },
    { id: "f2", name: "Location still", kind: "deliverable", audience: "team_and_client" },
    { id: "f3", name: "Call sheet", kind: "reference", audience: "team_and_client" },
  ];
  const updates: UpdateRow[] = [
    { id: "u1", body: "Production is the current phase. The shoot day is on the roadmap.", audience: "team_and_client", created_at: "2026-12-08T15:00:00.000Z" },
    { id: "u2", body: "Reference stills are in Files. This note stays with the team and the client.", audience: "team_and_client", created_at: "2026-12-06T15:00:00.000Z" },
  ];
  return { phases, miles, invoices, files, updates };
}

// Unpaid preview rooms should not talk about Production while the roadmap is still parked.
function previewUpdates(status: string): UpdateRow[] {
  const paid = ["deposit_paid", "paid", "in_production", "delivered", "complete", "active", "paused", "completed"].includes(status);
  if (paid) return previewModel().updates;
  return [
    { id: "u1", body: "Your proposal is ready. Accept it when you want the work to start.", audience: "team_and_client", created_at: "2026-12-08T15:00:00.000Z" },
    { id: "u2", body: "The plan opens after payment.", audience: "team_and_client", created_at: "2026-12-06T15:00:00.000Z" },
  ];
}

export default function ClientWorkspace({ project, preview = false }: { project: any; preview?: boolean }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>(() => {
    const wanted = typeof location !== "undefined" ? new URLSearchParams(location.search).get("tab") : "";
    const alias = TAB_ALIAS[wanted] || wanted;
    return (TABS.find(([id]) => id === alias)?.[0] ?? "overview");
  });
  const [depositOpen, setDepositOpen] = useState(() => typeof location !== "undefined" && new URLSearchParams(location.search).get("sheet") === "deposit");
  // Preview empty=1 paints the finished empty cards, so a blank tab can be reviewed with no database.
  const blank = preview && typeof location !== "undefined" && new URLSearchParams(location.search).get("empty") === "1";
  const [phases, setPhases] = useState<Phase[]>(preview ? previewModel().phases : []);
  const [miles, setMiles] = useState<Mile[]>(preview ? previewModel().miles : []);
  const [invoices, setInvoices] = useState<Invoice[]>(preview && !blank ? previewModel().invoices : []);
  const [files, setFiles] = useState<FileRow[]>(preview && !blank ? previewModel().files : []);
  const [updates, setUpdates] = useState<UpdateRow[]>(preview && !blank ? previewUpdates(project.client_status || "in_production") : []);
  const [proposal, setProposal] = useState<{ scope: string; price_cents: number; status: string; roadmap?: unknown } | null>(preview && !blank ? {
    scope: "A night film, told in one drive.\nOpening shot\nLocation stills\nFinal cut",
    price_cents: 250000,
    status: "sent",
    roadmap: previewModel().phases.map((p) => ({ title: p.title, due_on: p.due_on })),
  } : null);
  const [fileNote, setFileNote] = useState("");
  const [driveNotice, setDriveNotice] = useState("");
  // Status can move after Accept, so the next action updates without a reload.
  const [liveStatus, setLiveStatus] = useState(project.client_status || "in_production");
  const sheetOpen = typeof location !== "undefined" && new URLSearchParams(location.search).get("sheet") === "backing";
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [ready, setReady] = useState(preview);
  const status = liveStatus || project.client_status || "in_production";
  const pending = isPendingApproval(status);
  const distribute = canDistribute(status);
  const paid = ["deposit_paid", "paid", "in_production", "delivered", "complete", "active", "paused", "completed"].includes(status);
  // Accept stays on Proposal sent. After payment the client is not asked again.
  const canAccept = proposal?.status === "sent" && !paid && (status === "proposal_sent" || status === "accepted" || status === "in_review");
  useEffect(() => {
    const on = document.querySelector('.rz-toolbar [aria-selected="true"]');
    if (on && "scrollIntoView" in on) (on as HTMLElement).scrollIntoView({ inline: "center", block: "nearest" });
  }, [tab]);
  useEffect(() => {
    // Bring the current phase into the roadmap window, so later cards are a scroll away, not a mystery.
    const now = document.querySelector(".rz-road-card.is-now");
    if (now && "scrollIntoView" in now) (now as HTMLElement).scrollIntoView({ inline: "center", block: "nearest" });
  }, [tab, paid, status]);

  useEffect(() => {
    if (preview) return;
    const id = project.id;
    Promise.all([
      supabase.from("rz_phases" as never).select("id,position,title,starts_on,due_on,status").eq("release_id", id).order("position"),
      supabase.from("rz_milestones" as never).select("id,phase_id,position,title,deliverable,due_on,status,approval_required").eq("release_id", id).order("position"),
      supabase.from("rz_invoices" as never).select("id,kind,amount_cents,currency,status,due_on,public_url,milestone_id").eq("release_id", id),
      supabase.from("rz_files" as never).select("id,name,kind,audience,storage_path,web_view_link").eq("release_id", id).in("audience", ["team_and_client", "public"]),
      supabase.from("rz_updates" as never).select("id,body,audience,created_at").eq("release_id", id).order("created_at", { ascending: false }),
      supabase.from("rz_proposals" as never).select("scope,price_cents,status,roadmap").eq("release_id", id).order("created_at", { ascending: false }).limit(1),
    ]).then(([a, b, c, d, e, f]) => {
      if (a.data) setPhases(a.data as Phase[]);
      if (b.data) setMiles(b.data as Mile[]);
      if (c.data) setInvoices(c.data as Invoice[]);
      if (d.data) setFiles(d.data as FileRow[]);
      if (e.data) setUpdates(e.data as UpdateRow[]);
      const row = (f.data as { scope: string; price_cents: number; status: string; roadmap?: unknown }[] | null)?.[0];
      if (row) setProposal(row);
      setReady(true);
    }).catch(() => {
      setErr("This workspace could not load. Refresh and try again.");
      setReady(true);
    });
    supabase.functions.invoke("google-drive-workspace-files", { body: driveRequest(id, "list") }).then(({ data }) => {
      // Clients only see stored project files. Drive folder extras stay on the team side.
      const stored = (data?.stored || data?.files || []) as FileRow[];
      if (stored.length) setFiles(stored.filter((f) => f.audience !== "team"));
      if (data?.notice && !/Drive|connector|API_KEY|secret/i.test(String(data.notice))) setDriveNotice(String(data.notice));
    }).catch(() => setDriveNotice(""));
  }, [project.id, preview]);

  // One card per phase. The matching milestone, when there is one, carries Approve and Change.
  const cards = phases.length
    ? phases.map((p) => {
        const mile = miles.find((m) => m.phase_id === p.id) || miles.find((m) => m.title === p.title) || null;
        return { id: p.id, title: p.title, due: p.due_on, status: mile?.status || p.status, mile };
      })
    : miles.map((m) => ({ id: m.id, title: m.title, due: m.due_on, status: m.status, mile: m }));
  // The plan stays parked until payment, so Overview and the roadmap tell the same story.
  const roadCards = paid ? cards : cards.map((c) => ({ ...c, status: "planned" }));
  const current = paid ? (roadCards.find((c) => c.status === "in_progress") || roadCards.find((c) => c.status !== "approved" && c.status !== "done")) : null;
  const phaseIndex = current ? roadCards.findIndex((c) => c.id === current.id) + 1 : 0;
  const included = proposalIncludes(proposal?.scope);
  const timeline = proposalTimeline(proposal?.roadmap, phases);
  const cardW = 248;
  const cardH = 280;
  const gap = 18;
  const trackW = Math.max(640, 28 + cards.length * (cardW + gap));

  const pay = async (invoice: Invoice) => {
    if (preview) { setErr("A Square invoice link appears here after the team sends it."); return; }
    setBusy(invoice.id);
    const { data, error } = await supabase.functions.invoke("square-client-pay-link", { body: { invoice_id: invoice.id } });
    setBusy("");
    const url = data?.public_url || invoice.public_url;
    if (error || !url) { setErr("The pay link is not ready yet. Ask Rhozeland to send the invoice."); return; }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const acceptProposal = async () => {
    if (preview) {
      setProposal((p) => p ? { ...p, status: "accepted" } : p);
      setLiveStatus("accepted");
      setDepositOpen(true);
      return;
    }
    const { error } = await supabase.rpc("rz_accept_proposal" as never, { p_release: project.id } as never);
    if (error) { setErr("The proposal did not accept."); return; }
    setProposal((p) => p ? { ...p, status: "accepted" } : p);
    setLiveStatus("accepted");
    // The server reads the accepted price. The browser does not send an amount.
    await supabase.functions.invoke("square-create-invoice", { body: { release_id: project.id } });
    const refreshed = await supabase.from("rz_invoices" as never).select("id,kind,amount_cents,currency,status,due_on,public_url,milestone_id").eq("release_id", project.id);
    if (refreshed.data) setInvoices(refreshed.data as Invoice[]);
    setDepositOpen(true);
  };

  const openFile = async (file: FileRow) => {
    if (preview) { setFileNote("This preview file opens after the project is live."); return; }
    // Open through the project function, so a Drive link never asks the client to share a folder.
    const opened = await supabase.functions.invoke("google-drive-workspace-files", { body: driveRequest(project.id, "open", { row_id: file.id }) });
    if (opened.data?.url) { window.open(opened.data.url, "_blank", "noopener,noreferrer"); return; }
    if (file.storage_path && file.storage_path !== "external" && !file.storage_path.startsWith("drive:")) {
      const { data } = await supabase.storage.from("rz-files").createSignedUrl(file.storage_path, 120);
      if (data?.signedUrl) { window.open(data.signedUrl, "_blank", "noopener,noreferrer"); return; }
    }
    setFileNote("This file is not ready to open yet.");
  };

  const uploadFile = async (file: File) => {
    if (preview) { setFileNote("Preview only."); return; }
    if (file.size > 15 * 1024 * 1024) { setFileNote("Files must be under 15 MB."); return; }
    setFileNote("");
    const path = `${project.id}/${Date.now()}-${file.name}`;
    const stored = await supabase.storage.from("rz-files").upload(path, file);
    let rowId = "";
    if (!stored.error) {
      const inserted = await supabase.from("rz_files" as never).insert({ release_id: project.id, kind: "reference", storage_path: path, name: file.name, audience: "team_and_client", uploaded_by: (await supabase.auth.getUser()).data.user?.id } as never).select("id").maybeSingle();
      rowId = String((inserted.data as { id?: string } | null)?.id || "");
    }
    const buf = new Uint8Array(await file.arrayBuffer());
    let bin = "";
    for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
    const bytes = btoa(bin);
    // Drive is a copy. Passing the storage row id stops a second files row.
    await supabase.functions.invoke("google-drive-workspace-files", { body: driveRequest(project.id, "upload", { name: file.name, mime: file.type, content_base64: bytes, row_id: rowId }) }).catch(() => null);
    setFileNote(stored.error ? "The file did not save. Try again." : "File saved.");
    const listed = await supabase.from("rz_files" as never).select("id,name,kind,audience,storage_path,web_view_link").eq("release_id", project.id);
    if (listed.data) setFiles((listed.data as FileRow[]).filter((f) => f.audience !== "team"));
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
        {/* Bottom space lives in portal.css, so pending and tab pages share one rhythm. */}
        <div className="rz-lab-page">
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
      <div className={`rz-lab-page${tab === "messages" ? " is-chat" : ""}`}>
        <div className="rz-toolbar" role="tablist" aria-label="Workspace">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
          ))}
          <i className="split" />
          <span className="readout" style={{ color: "#fff", padding: "0 12px", fontWeight: 500 }}>{project.title || "Project"}</span>
        </div>
        {err && <p className="rz-banner" role="alert">{err}</p>}
        {/* The connection pill belongs with finished work, not on every client tab. */}
        {distribute && <RhozeosLink preview={preview ? "linked" : undefined} />}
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
            <StatusPath status={status}>
            {/* Accept proposal is already on this screen. A second Review proposal button is the same step twice. */}
            {!distribute && !canAccept && <NextCard status={status} onAct={() => { if (status === "accepted") setDepositOpen(true); if (status === "proposal_sent") setTab("payments"); if (status === "delivered") setTab("files"); }} />}
            {proposal && canAccept && (
              <article className="rz-next rz-proposal">
                <div>
                  <p>Proposal</p>
                  <h2>{formatCad(proposal.price_cents)}</h2>
                  {/* Scope stays sentence case. The kicker style is only for the label above. */}
                  <p className="rz-next-copy">{included[0] || "Full payment, due up front in CAD."}</p>
                  {included.length > 1 && (
                    <ul className="rz-proposal-list">
                      {included.slice(1).map((item) => <li key={item}>{item}</li>)}
                    </ul>
                  )}
                  {timeline.length > 0 && (
                    <>
                      {/* Dates sit under the included list so the client can see when each phase lands. */}
                      <p className="rz-proposal-kicker">Timeline</p>
                      <ol className="rz-proposal-time">
                        {timeline.map((step) => (
                          <li key={step.title}><b>{step.title}</b><span>{fmt(step.due_on || null)}</span></li>
                        ))}
                      </ol>
                    </>
                  )}
                </div>
                <button type="button" className="rz-pill" onClick={acceptProposal}>Accept proposal</button>
              </article>
            )}
          {/* Ink, white, and one dark accent. The old dune painting is gone. */}
          <div className="rz-road rz-road-plain">
            <div className="rz-road-head">
              <b>Roadmap</b>
              <span>{!paid && cards.length ? "Not started. The plan opens after payment." : cards.length ? `Phase ${phaseIndex} of ${cards.length}` : "No phases yet"}{current ? ` · ${current.title}` : ""}</span>
            </div>
            <div className="rz-road-scroll">
              <div className="rz-road-track" style={{ width: trackW }}>
                {roadCards.map((c, i) => {
                  const approved = paid && (c.status === "approved" || c.status === "done");
                  return (
                  <article key={c.id} className={`rz-road-card${paid && c.status === "in_progress" ? " is-now" : ""}`} style={{ left: 20 + i * (cardW + gap), top: 64, width: cardW, height: cardH }}>
                    <div className="rz-road-scrim">
                      <p className="rz-road-kicker">Phase {i + 1}</p>
                      <h3>{c.title}</h3>
                      <p className="rz-road-date">{fmt(c.due)}</p>
                      <p className="rz-road-state">{paid ? (statusWord[c.status] || "Upcoming") : "Not started"}</p>
                      {approved ? <span className="rz-road-chip">Approved</span> : paid ? (
                        <div className="rz-road-actions">
                          <button type="button" disabled={!c.mile} onClick={() => c.mile && decide(c.mile, "approved")}>Approve</button>
                          <button type="button" className="quiet" disabled={!c.mile} onClick={() => c.mile && decide(c.mile, "changes_requested")}>Change</button>
                        </div>
                      ) : null}
                    </div>
                  </article>
                  );
                })}
              </div>
            </div>
            {cards.length === 0 && <p className="rz-status">The roadmap appears here when Rhozeland publishes the plan.</p>}
            {cards.length > 1 && <p className="rz-road-hint">Scroll sideways to see later phases.</p>}
          </div>
          {paid && !distribute && <TakeToRhozeOS project={project} startOpen={sheetOpen} asCard />}
            </StatusPath>
            {!ready
              ? <div className="rz-skel-card" aria-label="Loading updates"><p>Loading updates.</p></div>
              : <UpdateFeed rows={updates.map((u) => ({ id: u.id, body: u.body, created_at: new Date(u.created_at).toLocaleString("en-CA", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) }))} />}
          </div>
        )}
        {tab === "messages" && (preview ? <MessageThread /> : <LiveMessages releaseId={project.id} title={project.title} />)}
        {tab === "payments" && (preview ? <PayHistory empty={blank} onDeposit={() => setDepositOpen(true)} /> : (
          <section className="rz-paylist" aria-label="Payments">
            <h2>Pay</h2>
            {!ready && <div className="rz-skel-card" aria-label="Loading payments"><p>Loading payments.</p></div>}
            {ready && canAccept && proposal && (
              <article className="rz-invoice">
                <div><b>Proposal</b><div>{proposal.scope || "Full payment, due up front in CAD."}</div></div>
                <div className="rz-invoice-meta"><b>{formatCad(proposal.price_cents)}</b></div>
                <button type="button" className="rz-pill" onClick={acceptProposal}>Accept proposal</button>
              </article>
            )}
            {ready && invoices.length === 0 && proposal?.status !== "sent" && (
              <div className="rz-empty">
                <h2>No invoices yet</h2>
                <p>When Rhozeland sends the proposal, the full CAD amount and the Square pay link show here.</p>
              </div>
            )}
            {ready && invoices.map((inv) => (
              <article key={inv.id} className="rz-invoice">
                <div><b>{invoiceLabel(inv.kind)}</b><div>{invoiceCopy(inv.kind)}</div></div>
                <div className="rz-invoice-meta">
                  <b>{formatCad(inv.amount_cents)}</b>
                  <span className={`rz-chip ${inv.status === "paid" ? "paid" : "due"}`}>{statusWord[inv.status] || inv.status}</span>
                </div>
                {inv.status !== "paid" && <button type="button" className="rz-pill" disabled={busy === inv.id} onClick={() => pay(inv)}>{busy === inv.id ? "Opening Square" : "Pay in full"}</button>}
              </article>
            ))}
          </section>
        ))}
        {tab === "calls" && <ProjectBooking releaseId={project.id} preview={preview} empty={blank} onRequest={() => setTab("messages")} />}
        {tab === "board" && <div className="rz-board-wrap"><LiquidBoard releaseId={preview ? undefined : project.id} seed={preview ? demoBoard() : undefined} shapeOpen={preview} /></div>}
        {tab === "files" && (
          <div className="rz-files-stack">
          {preview ? <DeliverablePanel empty={blank} /> : <LiveDeliverables releaseId={project.id} />}
          <section className="rz-files" aria-label="Files">
            <div className="rz-files-head">
              <h2>Files</h2>
              {/* Preview keeps the same Upload pill as a live project, so the Files tab never looks read-only. */}
              <label className="rz-pill">
                Upload a file
                <input type="file" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadFile(file); }} />
              </label>
            </div>
            {driveNotice && <p className="rz-banner">{driveNotice}</p>}
            {fileNote && <p className="rz-banner">{fileNote}</p>}
            {!ready && <div className="rz-skel-card" aria-label="Loading files"><p>Loading files.</p></div>}
            {ready && files.length === 0 && (
              <div className="rz-empty">
                <h2>No files yet</h2>
                <p>Upload a file for this project. Rhozeland files show here too.</p>
              </div>
            )}
            <div className="rz-file-grid">
              {files.map((f) => (
                <article key={f.id} className="rz-file">
                  {/* Compact row: type mark, name, and Open. No empty thumbnail well. */}
                  <i aria-hidden="true">{fileMark(f.kind)}</i>
                  <div>
                    <b>{f.name || "File"}</b>
                    <small>{f.kind || "file"}</small>
                  </div>
                  <button type="button" className="rz-pill rz-pill--glass" onClick={() => openFile(f)}>Open</button>
                </article>
              ))}
            </div>
          </section>
          </div>
        )}
        <DepositGate open={depositOpen} onClose={() => setDepositOpen(false)} project={project.title || "Project"} amount={invoices[0] ? formatCad(invoices[0].amount_cents) : proposal ? formatCad(proposal.price_cents) : "CAD"} onPay={() => { const due = invoices.find((inv) => inv.status !== "paid"); if (due) void pay(due); }} />
      </div>
    </div>
  );
}

const uid = () => Math.random().toString(36).slice(2);
