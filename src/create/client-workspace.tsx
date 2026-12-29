// Client project workspace. Same tool language as the Creator Board: the shared mesh,
// a rounded artboard, glass cards, and a black pill. Not an admin table.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import ClientMoodBoard from "./ClientMoodBoard";
import TakeToRhozeOS from "./TakeToRhozeOS";
import DistributeButton from "./DistributeButton";
import RhozeosLink from "./RhozeosLink";
import { PendingApproval } from "./PendingApproval";
import { canDistribute, isPendingApproval } from "./workspace-gate";
import { DeliverablePanel, DepositGate, LiveDeliverables, NextCard, UpdateFeed } from "./portal-panels";
import { proposalIncludes, statusLabel } from "./portal-model";
import ProjectBooking from "./ProjectBooking";
import { driveRequest, formatCad } from "./client-access";
import SquarePayForm from "./SquarePayForm";
import WorkspaceBell from "./WorkspaceBell";
import WorkspaceFiles, { type BrowseRow } from "./WorkspaceFiles";
import WorkspaceChat from "./WorkspaceChat";
import ProjectDashboard from "./ProjectDashboard";
import { formatDay } from "./workspace-metrics";
import "./liquid-board.css";
import "./portal.css";
import "./workspace-phase1.css";

export type Phase = { id: string; position: number; title: string; starts_on: string | null; due_on: string | null; status: string };
export type Mile = { id: string; phase_id: string | null; position: number; title: string; deliverable: string | null; due_on: string | null; status: string; approval_required: boolean };
export type Invoice = { id: string; kind: string; amount_cents: number; currency: string; status: string; due_on: string | null; public_url: string | null; milestone_id: string | null };
export type FileRow = BrowseRow & { storage_path?: string | null; web_view_link?: string | null };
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
  // Years stay visible so a November date cannot be read as next year by accident.
  return formatDay(d);
}

function phaseIsStale(due: string | null, status: string) {
  if (!due) return false;
  const day = new Date(due + (due.length === 10 ? "T12:00:00" : ""));
  if (Number.isNaN(day.getTime())) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return day < today && status !== "done" && status !== "approved";
}

/** Preview layout so the tool can be reviewed before a brief exists. Dev only. */
export function previewModel() {
  const phases: Phase[] = [
    { id: "p1", position: 1, title: "Concept", starts_on: "2027-01-18", due_on: "2027-01-22", status: "done" },
    { id: "p2", position: 2, title: "Pre-production", starts_on: "2027-01-25", due_on: "2027-02-05", status: "done" },
    { id: "p3", position: 3, title: "Production", starts_on: "2027-02-08", due_on: "2027-02-12", status: "in_progress" },
    { id: "p4", position: 4, title: "Edit and colour", starts_on: "2027-02-15", due_on: "2027-02-22", status: "upcoming" },
    { id: "p5", position: 5, title: "Delivery", starts_on: "2027-02-23", due_on: "2027-03-01", status: "upcoming" },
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
    { id: "fold1", name: "Drafts", kind: "folder", audience: "team_and_client", is_folder: true, drive_file_id: "fold1" },
    { id: "f1", name: "Shot list", kind: "reference", audience: "team_and_client", drive_parent_id: "fold1", mime_type: "application/pdf" },
    { id: "f2", name: "Location still", kind: "deliverable", audience: "team_and_client", mime_type: "image/jpeg", thumbnail_url: "/images/cozal-holy-water-thumb.webp" },
    { id: "f3", name: "Call sheet", kind: "reference", audience: "team_and_client", mime_type: "application/vnd.google-apps.document" },
    { id: "f5", name: "Opening cut", kind: "deliverable", audience: "team_and_client", mime_type: "video/mp4", thumbnail_url: "/images/holy-water-thumb.jpg" },
    { id: "f4", name: "Internal budget", kind: "reference", audience: "team", mime_type: "application/pdf" },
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
    { id: "u1", body: "Your estimate is ready. Approve it when you want the work to start.", audience: "team_and_client", created_at: "2026-12-08T15:00:00.000Z" },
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
  const previewPaid = ["accepted", "deposit_paid", "paid", "in_production", "delivered", "complete", "active", "completed"].includes(project.client_status || "");
  const [invoices, setInvoices] = useState<Invoice[]>(preview && !blank && previewPaid ? previewModel().invoices : []);
  const [files, setFiles] = useState<FileRow[]>(preview && !blank ? previewModel().files : []);
  const [updates, setUpdates] = useState<UpdateRow[]>(preview && !blank ? previewUpdates(project.client_status || "in_production") : []);
  const [proposal, setProposal] = useState<{ scope: string; price_cents: number; status: string; roadmap?: unknown; valid_until?: string | null; line_items?: { label: string; qty: number; unit_cents: number }[] } | null>(preview && !blank ? {
    scope: "A night film, told in one drive.\nOpening shot\nLocation stills\nFinal cut",
    price_cents: 250000,
    status: (project.client_status === "accepted" || project.client_status === "in_production") ? "accepted" : "sent",
    valid_until: "2027-01-15",
    line_items: [
      { label: "Night film", qty: 1, unit_cents: 200000 },
      { label: "Location stills", qty: 1, unit_cents: 50000 },
    ],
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
  const [receipt, setReceipt] = useState("");
  const [accessFile, setAccessFile] = useState("");
  const [deliverables, setDeliverables] = useState<{ id?: string; status: string; title: string }[]>(preview ? [{ id: "d1", status: "in_review", title: "Opening shot" }] : []);
  const [versions, setVersions] = useState<{ version: number }[]>(preview ? [{ version: 2 }] : []);
  const [calls, setCalls] = useState<{ slot_start: string }[]>(preview ? [{ slot_start: "2026-12-30T15:00:00.000Z" }] : []);
  const status = liveStatus || project.client_status || "in_production";
  const pending = isPendingApproval(status);
  const distribute = canDistribute(status);
  const paid = ["deposit_paid", "paid", "in_production", "delivered", "complete", "active", "paused", "completed"].includes(status);
  // Accept stays on Proposal sent. After payment the client is not asked again.
  const canAccept = proposal?.status === "sent" && !paid && (status === "proposal_sent" || status === "accepted" || status === "in_review" || status === "estimate_sent");
  useEffect(() => {
    const on = document.querySelector('.rz-project-tabs [aria-selected="true"]') as HTMLElement | null;
    const bar = on?.parentElement;
    // Scroll only the tab strip. scrollIntoView was shifting the whole phone page sideways.
    if (on && bar) bar.scrollLeft = Math.max(0, on.offsetLeft - 24);
  }, [tab]);

  useEffect(() => {
    if (preview) return;
    const id = project.id;
    Promise.all([
      supabase.from("rz_phases" as never).select("id,position,title,starts_on,due_on,status").eq("release_id", id).order("position"),
      supabase.from("rz_milestones" as never).select("id,phase_id,position,title,deliverable,due_on,status,approval_required").eq("release_id", id).order("position"),
      supabase.from("rz_invoices" as never).select("id,kind,amount_cents,currency,status,due_on,public_url,milestone_id").eq("release_id", id),
      supabase.from("rz_files" as never).select("id,name,kind,audience,storage_path,web_view_link,drive_file_id,drive_parent_id,is_folder,thumbnail_url,mime_type").eq("release_id", id).in("audience", ["team_and_client", "public"]),
      supabase.from("rz_updates" as never).select("id,body,audience,created_at").eq("release_id", id).order("created_at", { ascending: false }),
      supabase.from("rz_proposals" as never).select("scope,price_cents,status,roadmap,valid_until,line_items").eq("release_id", id).order("created_at", { ascending: false }).limit(1),
      supabase.from("rz_deliverables" as never).select("id,title,status").eq("release_id", id),
      supabase.rpc("rz_project_calls" as never, { p_release: id } as never),
    ]).then(async ([a, b, c, d, e, f, g, h]) => {
      if (a.data) setPhases(a.data as Phase[]);
      if (b.data) setMiles(b.data as Mile[]);
      if (c.data) setInvoices(c.data as Invoice[]);
      if (d.data) setFiles(d.data as FileRow[]);
      if (e.data) setUpdates(e.data as UpdateRow[]);
      const row = (f.data as { scope: string; price_cents: number; status: string; roadmap?: unknown; valid_until?: string | null; line_items?: { label: string; qty: number; unit_cents: number }[] }[] | null)?.[0];
      if (row) setProposal(row);
      if (g.data) {
        const rows = g.data as { id: string; status: string; title: string }[];
        setDeliverables(rows);
        // Revisions used come from stored version numbers, not from a guessed count.
        if (rows.length) {
          const listed = await supabase.from("rz_deliverable_versions" as never).select("version").in("deliverable_id", rows.map((row) => row.id));
          if (listed.data) setVersions(listed.data as { version: number }[]);
        }
      }
      if (h.data) setCalls(h.data as { slot_start: string }[]);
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

  const pay = async (invoice: Invoice) => {
    if (preview) { setErr("A Square invoice link appears here after you approve the estimate."); return; }
    setBusy(invoice.id);
    const { data, error } = await supabase.functions.invoke("square-client-pay-link", { body: { invoice_id: invoice.id } });
    setBusy("");
    const url = data?.public_url || invoice.public_url;
    if (error || !url) { setErr("The pay link is not ready yet. Ask Rhozeland to send the invoice."); return; }
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const payInPage = async (invoice: Invoice, token: string) => {
    if (preview) return { ok: false, error: "Preview only. Payments are unavailable here." };
    // The token is one-time. The amount stays on the server.
    const { data, error } = await supabase.functions.invoke("square-pay-invoice", { body: { invoice_id: invoice.id, source_id: token } });
    if (error && !data) return { ok: false, uncertain: true };
    if (error || data?.error) return { ok: false, error: data?.error || "The payment did not go through." };
    setInvoices((rows) => rows.map((row) => row.id === invoice.id ? { ...row, status: "paid" } : row));
    setLiveStatus("in_production");
    if (data?.receipt_url) setReceipt(String(data.receipt_url));
    return { ok: true };
  };

  const acceptProposal = async () => {
    if (preview) {
      setProposal((p) => p ? { ...p, status: "accepted" } : p);
      setLiveStatus("accepted");
      setInvoices(previewModel().invoices);
      setTab("payments");
      return;
    }
    // Approval is the first Square step. The browser still does not send an amount.
    const { data, error } = await supabase.functions.invoke("estimate-approve", { body: { release_id: project.id } });
    if (error || data?.error) { setErr(data?.error || "The estimate did not approve."); return; }
    setProposal((p) => p ? { ...p, status: "accepted" } : p);
    setLiveStatus("accepted");
    const refreshed = await supabase.from("rz_invoices" as never).select("id,kind,amount_cents,currency,status,due_on,public_url,milestone_id").eq("release_id", project.id);
    if (refreshed.data) setInvoices(refreshed.data as Invoice[]);
    setTab("payments");
  };

  const askChanges = async () => {
    const noteText = note.trim() || "Please revise the estimate.";
    if (preview) { setProposal((p) => p ? { ...p, status: "revision_requested" } : p); return; }
    const { error } = await supabase.rpc("rz_request_estimate_changes" as never, { p_release: project.id, p_note: noteText } as never);
    if (error) { setErr("The change request did not send."); return; }
    setProposal((p) => p ? { ...p, status: "revision_requested" } : p);
    setNote("");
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
    setFileNote(`Could not open ${file.name || "this file"}.`);
    setAccessFile(file.name || "this file");
  };

  const requestAccess = () => {
    setTab("messages");
    setFileNote(`Ask Rhozeland for access to ${accessFile}.`);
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
      <div className={`rz-lab-page rz-tab-panel${tab === "messages" ? " is-chat" : ""}`} key={tab}>
        <div className="rz-project-bar">
          {/* Phone keeps the project name and notes above the scrolling tab row. */}
          <div className="rz-project-meta">
            <span className="readout">{project.title || "Project"}</span>
            <WorkspaceBell preview={preview} />
          </div>
          <div className="rz-toolbar rz-project-nav" role="tablist" aria-label="Workspace">
            <span className="readout rz-project-inline">{project.title || "Project"}</span>
            <div className="rz-project-tabs">
              {TABS.map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>
              ))}
            </div>
            <div className="rz-project-side rz-project-inline">
              <span className="rz-avatars" aria-hidden="true"><i>R</i><i>{(project.creator_name || "You").slice(0, 1)}</i></span>
              <WorkspaceBell preview={preview} />
            </div>
          </div>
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
          <ProjectDashboard
            title={project.title || "Project"}
            cover={project.cover_url || files.find((file) => file.thumbnail_url)?.thumbnail_url || null}
            statusLabel={statusLabel(status)}
            phases={roadCards.map((card) => ({ id: card.id, title: card.title, due_on: card.due, status: paid ? card.status : "planned" }))}
            paid={paid}
            metrics={{
              deliverables,
              versions,
              files: files.filter((file) => file.audience !== "team" && file.audience !== "team_only"),
              invoices,
              calls,
              updates,
            }}
            action={(
              <div className="rz-hero-action">
                {canAccept && <button type="button" className="rz-pill rz-pill-accent" onClick={acceptProposal}>Approve estimate</button>}
                {proposal?.status === "accepted" && !paid && <button type="button" className="rz-pill rz-pill-accent" onClick={() => setTab("payments")}>Go to payment</button>}
                {!distribute && !canAccept && proposal?.status !== "accepted" && <NextCard status={status} onAct={() => { if (status === "accepted") setTab("payments"); if (status === "proposal_sent") setTab("payments"); if (status === "delivered") setTab("files"); }} />}
              </div>
            )}
            updates={!ready
              ? <div className="rz-skel-card" aria-label="Loading updates"><p>Loading updates.</p></div>
              : <UpdateFeed rows={updates.map((u) => ({ id: u.id, body: u.body, created_at: new Date(u.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) }))} />}
          >
            {proposal && canAccept && (
              <article className="rz-estimate">
                <h2>Review your estimate</h2>
                <p className="rz-next-copy">{included[0] || "Full payment, due up front in CAD."}</p>
                <p className="rz-estimate-label">Included</p>
                <div className="rz-line-table">
                  {(proposal.line_items || []).length > 0 ? (proposal.line_items || []).map((item) => (
                    <div key={item.label} className="rz-line-item"><span>{item.label}</span><span>{formatCad(item.qty * item.unit_cents)}</span></div>
                  )) : included.slice(1).map((item) => (
                    <div key={item} className="rz-line-item"><span>{item}</span><span /></div>
                  ))}
                  {/* The total appears once, on this row. */}
                  <div className="rz-line-item is-total"><span>Total</span><span>{formatCad(proposal.price_cents)}</span></div>
                </div>
                {proposal.valid_until && <p className="rz-next-copy">Valid through {fmt(proposal.valid_until)}</p>}
                <p className="rz-next-copy">You'll pay on the next step.</p>
                <div className="rz-estimate-actions">
                  <button type="button" className="rz-pill rz-pill--glass" onClick={() => void askChanges()}>Request changes</button>
                </div>
              </article>
            )}
            {/* Planned dates stay visible before payment, so the client can see the shape of the work. */}
            <div className="rz-road rz-road-plain">
              <div className="rz-road-head">
                <b>Roadmap</b>
                <span>{!paid && cards.length ? "Planned dates" : cards.length ? `Phase ${phaseIndex} of ${cards.length}` : "No phases yet"}{current ? ` · ${current.title}` : ""}</span>
              </div>
              {cards.length > 0 && (
              <div className="rz-road-rows">
                {roadCards.map((c, i) => {
                  const approved = paid && (c.status === "approved" || c.status === "done");
                  const stale = phaseIsStale(c.due, c.status);
                  return (
                  <article key={c.id} className={`rz-road-row${paid && c.status === "in_progress" ? " is-now" : ""}`}>
                    <p className="rz-road-kicker">Phase {i + 1}</p>
                    <h3>{c.title}</h3>
                    <p className="rz-road-date">{fmt(c.due)}</p>
                    <p className="rz-road-state">{stale ? "Needs team review" : paid ? (statusWord[c.status] || "Upcoming") : "Planned"}</p>
                    {approved ? <span className="rz-road-chip">Approved</span> : paid ? (
                      <div className="rz-road-actions">
                        <button type="button" disabled={!c.mile} onClick={() => c.mile && decide(c.mile, "approved")}>Approve</button>
                        <button type="button" className="quiet" disabled={!c.mile} onClick={() => c.mile && decide(c.mile, "changes_requested")}>Request changes</button>
                      </div>
                    ) : null}
                  </article>
                  );
                })}
              </div>
              )}
              {cards.length === 0 && <p className="rz-status">The roadmap appears here when Rhozeland publishes the plan.</p>}
            </div>
            {paid && !distribute && <TakeToRhozeOS project={project} startOpen={sheetOpen} asCard />}
          </ProjectDashboard>
        )}
        {tab === "messages" && <WorkspaceChat releaseId={project.id} title={project.title} preview={preview} deliverableTitle={deliverables[0]?.title || (preview ? "Opening shot" : undefined)} />}
        {tab === "payments" && (
          <section className="rz-paylist" aria-label="Payments">
            <h2>Pay</h2>
            {!ready && <div className="rz-skel-card" aria-label="Loading payments"><p>Loading payments.</p></div>}
            {ready && canAccept && (
              <div className="rz-empty">
                <h2>Approve the estimate first</h2>
                <p>Pay opens after you approve the estimate on Overview.</p>
                <button type="button" className="rz-pill" onClick={() => setTab("overview")}>Review your estimate</button>
              </div>
            )}
            {ready && invoices.length === 0 && proposal?.status !== "sent" && proposal?.status !== "accepted" && !canAccept && (
              <div className="rz-empty">
                <h2>No invoices yet</h2>
                <p>When you approve the estimate, the full CAD amount and the pay form show here.</p>
              </div>
            )}
            {ready && invoices.filter((inv) => inv.amount_cents > 0).map((inv) => (
              <div key={inv.id} className="rz-pay-layout">
                <aside className="rz-pay-summary">
                  <p className="rz-estimate-label">Estimate summary</p>
                  <h2>{project.title || "Project"}</h2>
                  {proposal?.scope && <p className="rz-admin-scope">{proposal.scope.split("\n")[0]}</p>}
                  <div className="rz-line-table">
                    {(proposal?.line_items || []).map((item) => (
                      <div key={item.label} className="rz-line-item"><span>{item.label}</span><span>{formatCad(item.qty * item.unit_cents)}</span></div>
                    ))}
                    <div className="rz-line-item is-total"><span>Total</span><span>{formatCad(inv.amount_cents)}</span></div>
                  </div>
                  <p className="rz-next-copy">Payment opens after approval.</p>
                </aside>
                <article className="rz-checkout-panel">
                  {inv.status === "paid" ? (
                    <>
                      <p className="rz-checkout-amount">Paid · {formatCad(inv.amount_cents)}</p>
                      {receipt && <a className="rz-file-link" href={receipt} target="_blank" rel="noreferrer">View receipt ↗</a>}
                    </>
                  ) : (
                    <>
                      <SquarePayForm
                        preview={preview}
                        hostedOnly={!preview && Boolean(inv.public_url)}
                        amountLabel={formatCad(inv.amount_cents)}
                        projectTitle={project.title || "Project"}
                        onToken={(token) => payInPage(inv, token)}
                        onHosted={() => void pay(inv)}
                      />
                      <button type="button" className="rz-file-link" disabled={preview || busy === inv.id} onClick={() => pay(inv)}>{busy === inv.id ? "Opening Square" : "Need a Square invoice?"}</button>
                    </>
                  )}
                </article>
              </div>
            ))}
          </section>
        )}
        {tab === "calls" && <ProjectBooking releaseId={project.id} preview={preview} empty={blank} onRequest={() => setTab("messages")} />}
        {tab === "board" && <div className="rz-board-wrap"><ClientMoodBoard releaseId={preview ? undefined : project.id} preview={preview} /></div>}
        {tab === "files" && (
          <div className="rz-files-stack">
          {preview ? <DeliverablePanel empty={blank} /> : <LiveDeliverables releaseId={project.id} />}
          <div className="rz-files-head">
            <h2>Files</h2>
            <label className="rz-pill rz-pill--glass">
              Upload a file
              <input type="file" hidden onChange={(e) => { const file = e.target.files?.[0]; if (file) void uploadFile(file); }} />
            </label>
          </div>
          {driveNotice && <p className="rz-banner">{driveNotice}</p>}
          {fileNote && <p className="rz-banner">{fileNote}</p>}
          {accessFile && <button type="button" className="rz-file-link" onClick={requestAccess}>Request access</button>}
          {!ready && <div className="rz-skel-card" aria-label="Loading files"><p>Loading files.</p></div>}
          {ready && <WorkspaceFiles files={files.filter((f) => f.audience !== "team")} preview={preview} onOpen={(file) => void openFile(file as FileRow)} />}
          </div>
        )}
        <DepositGate open={depositOpen} onClose={() => setDepositOpen(false)} project={project.title || "Project"} amount={invoices[0] ? formatCad(invoices[0].amount_cents) : proposal ? formatCad(proposal.price_cents) : "CAD"} onPay={() => { const due = invoices.find((inv) => inv.status !== "paid"); if (due) void pay(due); }} />
      </div>
    </div>
  );
}

const uid = () => Math.random().toString(36).slice(2);
