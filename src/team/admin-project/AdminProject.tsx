// Team view of one client workspace. Same facts the client sees, plus team-only tools.
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { formatCad } from "@/create/client-access";
import { estimateStatusLabel, estimateTotalCents, type LineItem } from "../../../supabase/functions/_shared/estimate-flow";
import ClientWorkspace from "@/create/client-workspace";
import WorkspaceFiles, { type BrowseRow } from "@/create/WorkspaceFiles";
import { readableStatus } from "@/create/portal-panels";
import { ADMIN_PREVIEW, ADMIN_PREVIEW_CALLS, ADMIN_PREVIEW_DELIVERABLES, ADMIN_PREVIEW_ESTIMATE, ADMIN_PREVIEW_FILES, ADMIN_PREVIEW_PHASES, ADMIN_PREVIEW_UPDATES } from "./preview-model";
import "@/create/workspace-phase1.css";
import "./admin-project.css";

type Phase = { id: string; title: string; due_on: string | null; status: string; position: number };
type Estimate = { id: string; scope: string; price_cents: number; status: string; valid_until?: string | null; line_items?: LineItem[] };
type Invoice = { id: string; amount_cents: number; status: string; public_url: string | null };

function fmtDay(d: string | null | undefined) {
  if (!d) return "Date open";
  const day = new Date(d + (d.length === 10 ? "T12:00:00" : ""));
  if (Number.isNaN(day.getTime())) return d;
  return day.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

const STATUS_LABEL: Record<string, string> = {
  proposal_sent: "Estimate sent",
  accepted: "Approved",
  in_production: "In production",
  pending_approval: "Waiting for approval",
  paid: "Paid",
  active: "Active",
  completed: "Completed",
};

export default function AdminProject() {
  const { id = "" } = useParams();
  const preview = import.meta.env.DEV && (id === "preview" || (typeof window !== "undefined" && window.location.hash.includes("preview=1")));
  const [project, setProject] = useState<any>(preview ? ADMIN_PREVIEW : null);
  const [estimate, setEstimate] = useState<Estimate | null>(preview ? ADMIN_PREVIEW_ESTIMATE : null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [phases, setPhases] = useState<Phase[]>(preview ? ADMIN_PREVIEW_PHASES : []);
  const [files, setFiles] = useState<BrowseRow[]>(preview ? ADMIN_PREVIEW_FILES : []);
  const [updates, setUpdates] = useState(preview ? ADMIN_PREVIEW_UPDATES : [] as { id: string; body: string }[]);
  const [deliverables, setDeliverables] = useState(preview ? ADMIN_PREVIEW_DELIVERABLES : [] as { id: string; title: string; status: string }[]);
  const [calls, setCalls] = useState(preview ? ADMIN_PREVIEW_CALLS : [] as { booking_id: string; slot_start: string; meet_url: string | null }[]);
  const [scope, setScope] = useState(preview ? ADMIN_PREVIEW_ESTIMATE.scope : "");
  const [lines, setLines] = useState<LineItem[]>(preview ? ADMIN_PREVIEW_ESTIMATE.line_items : [{ label: "", qty: 1, unit_cents: 0 }]);
  const [validUntil, setValidUntil] = useState(preview ? "2027-01-15" : "");
  const [folderQuery, setFolderQuery] = useState("");
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const [note, setNote] = useState("");
  const [asClient, setAsClient] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);
  // Sent estimates stay read-only until the team chooses Edit estimate.
  const [editing, setEditing] = useState(!preview);
  const [datesOpen, setDatesOpen] = useState(false);
  const total = estimateTotalCents(lines, 0);
  const sent = estimate?.status === "sent" || estimate?.status === "accepted" || estimate?.status === "revision_requested";

  const load = async () => {
    if (preview || !id) return;
    const [{ data: release }, { data: estimates }, { data: invoices }, { data: phaseRows }, listed, updateRows, deliverableRows, callRows] = await Promise.all([
      supabase.from("releases").select("id,title,creator_name,creator_email,client_status,assigned_to,priority,email_notifications_enabled,drive_folder_id").eq("id", id).maybeSingle(),
      supabase.from("rz_proposals" as never).select("id,scope,price_cents,status,valid_until,line_items").eq("release_id", id).order("created_at", { ascending: false }).limit(1),
      supabase.from("rz_invoices" as never).select("id,amount_cents,status,public_url").eq("release_id", id).order("created_at", { ascending: false }).limit(1),
      supabase.from("rz_phases" as never).select("id,title,due_on,status,position").eq("release_id", id).order("position"),
      supabase.functions.invoke("google-drive-workspace-files", { body: { release_id: id, action: "list" } }),
      supabase.from("rz_updates" as never).select("id,body").eq("release_id", id).order("created_at", { ascending: false }).limit(8),
      supabase.from("rz_deliverables" as never).select("id,title,status").eq("release_id", id).order("created_at", { ascending: false }).limit(8),
      supabase.rpc("rz_project_calls" as never, { p_release: id } as never),
    ]);
    if (release) setProject(release);
    const row = (estimates as Estimate[] | null)?.[0] || null;
    setEstimate(row);
    if (row) {
      setScope(row.scope);
      setValidUntil(row.valid_until || "");
      setLines(Array.isArray(row.line_items) && row.line_items.length ? row.line_items : [{ label: row.scope || "Project", qty: 1, unit_cents: row.price_cents }]);
      setEditing(row.status === "draft" || !row.status);
    }
    setInvoice(((invoices as Invoice[] | null) || [])[0] || null);
    setPhases((phaseRows as Phase[]) || []);
    setFiles(((listed.data?.stored || listed.data?.files || []) as BrowseRow[]));
    setUpdates(((updateRows.data as { id: string; body: string }[]) || []));
    setDeliverables(((deliverableRows.data as { id: string; title: string; status: string }[]) || []));
    setCalls(((callRows.data as { booking_id: string; slot_start: string; meet_url: string | null }[]) || []));
  };

  useEffect(() => { void load(); }, [id, preview]);

  const saveAndSend = async () => {
    if (preview) { setEstimate({ id: "est1", scope, price_cents: total, status: "sent", valid_until: validUntil, line_items: lines }); setConfirmSend(false); setEditing(false); setNote("Estimate sent in preview."); return; }
    const saved = await supabase.rpc("rz_save_estimate" as never, { p_release: id, p_scope: scope, p_price_cents: total, p_line_items: lines, p_valid_until: validUntil || null, p_roadmap: [] } as never);
    if (saved.error || !saved.data) { setNote("The estimate did not save."); return; }
    const sent = await supabase.rpc("rz_send_estimate" as never, { p_release: id, p_estimate: saved.data } as never);
    setNote(sent.error ? "The estimate did not send." : "Estimate sent. No invoice yet.");
    setConfirmSend(false);
    setEditing(false);
    void load();
  };

  const searchFolders = async () => {
    if (preview) { setFolders([{ id: "folder-sample", name: "Night Drive files" }]); return; }
    const { data } = await supabase.functions.invoke("google-drive-list", { body: { q: folderQuery } });
    setFolders(((data?.files || []) as { id: string; name: string; mimeType?: string }[]).filter((f) => !f.mimeType || f.mimeType.includes("folder")));
  };

  const attach = async (folderId: string) => {
    if (preview) { setNote("Folder attached in preview. Files stay team only until you share them."); return; }
    const { data, error } = await supabase.functions.invoke("google-drive-project-folder", { body: { release_id: id, action: "link", folder_id: folderId } });
    if (error || data?.error) { setNote(data?.error || "The folder did not attach."); return; }
    await supabase.functions.invoke("google-drive-sync", { body: { release_id: id } });
    setNote("Folder attached. Files stay team only until you choose what the client sees.");
    void load();
  };

  const savePhase = async (phase: Phase) => {
    if (preview) { setPhases((rows) => rows.map((row) => row.id === phase.id ? phase : row)); return; }
    await supabase.rpc("rz_save_phase" as never, { p_release: id, p_phase: phase.id, p_title: phase.title, p_due_on: phase.due_on, p_status: phase.status, p_position: phase.position } as never);
  };

  if (asClient && project) {
    return (
      <div className="rz-admin-project">
        <div className="rz-admin-strip">
          <b>Preview as client</b>
          <button type="button" className="rz-admin-pill quiet" onClick={() => setAsClient(false)}>Back to team view</button>
        </div>
        <ClientWorkspace project={project} preview={preview} />
      </div>
    );
  }

  if (!project) return <p>Opening the project.</p>;

  return (
    <div className="rz-admin-project">
      <p className="rz-admin-back"><a href="#/projects?tab=pipeline">Projects</a></p>
      <div className="rz-admin-strip">
        <h1>{project.title || "Project"}</h1>
        <span className="rz-status-pill">{estimate?.status === "sent" ? "Estimate sent · Awaiting client approval" : (STATUS_LABEL[project.client_status] || project.client_status)}</span>
        <button type="button" className="rz-admin-pill quiet" onClick={() => setAsClient(true)}>Preview as client</button>
        <a className="rz-admin-pill quiet" href={`/workspace/${project.id}`}>Open client workspace</a>
      </div>
      <div className="rz-status-strip">
        <div><small>Estimate</small><b>{estimateStatusLabel(estimate?.status)}</b></div>
        <div><small>Approval</small><b>{estimate?.status === "accepted" ? "Approved" : estimate?.status === "revision_requested" ? "Changes requested" : "Awaiting client approval"}</b></div>
        <div><small>Payment</small><b>{invoice ? `${readableStatus(invoice.status)} · ${formatCad(invoice.amount_cents)}` : "Payment opens after approval"}</b></div>
      </div>
      {note && <p>{note}</p>}
      <div className="rz-admin-grid">
        <section className="rz-admin-card">
          <h2>Estimate</h2>
          {sent && !editing ? (
            <>
              <p className="rz-admin-scope">{scope}</p>
              <div className="rz-line-table">
                {lines.map((line) => (
                  <div key={line.label} className="rz-line-item"><span>{line.label}</span><span>{formatCad(line.qty * line.unit_cents)}</span></div>
                ))}
                <div className="rz-line-item is-total"><span>Total</span><span>{formatCad(total)}</span></div>
              </div>
              <p>Valid through {fmtDay(validUntil)}</p>
              <p>Payment opens after approval</p>
              <button type="button" className="rz-admin-pill quiet" onClick={() => setEditing(true)}>Edit estimate</button>
            </>
          ) : (
            <>
              <label>Scope and deliverables<textarea value={scope} onChange={(e) => setScope(e.target.value)} rows={4} /></label>
              <div className="rz-line-head"><span>Item</span><span>Qty</span><span>Amount (CAD)</span></div>
              {lines.map((line, i) => (
                <div key={i} className="rz-line-row">
                  <input value={line.label} aria-label={`Line ${i + 1} name`} onChange={(e) => setLines((rows) => rows.map((row, n) => n === i ? { ...row, label: e.target.value } : row))} />
                  <input value={line.qty} aria-label={`Line ${i + 1} quantity`} onChange={(e) => setLines((rows) => rows.map((row, n) => n === i ? { ...row, qty: Number(e.target.value) || 0 } : row))} />
                  <input value={(line.unit_cents / 100).toString()} aria-label={`Line ${i + 1} amount`} onChange={(e) => setLines((rows) => rows.map((row, n) => n === i ? { ...row, unit_cents: Math.round(Number(e.target.value) * 100) || 0 } : row))} />
                </div>
              ))}
              <button type="button" className="rz-admin-pill quiet" onClick={() => setLines((rows) => [...rows, { label: "", qty: 1, unit_cents: 0 }])}>Add line</button>
              <label>Valid through<input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} /></label>
              <p className="rz-admin-amount">Total {formatCad(total)}</p>
              {!confirmSend ? (
                <button type="button" className="rz-admin-pill" onClick={() => setConfirmSend(true)}>{sent ? "Send revised estimate" : "Send estimate"}</button>
              ) : (
                <div>
                  <p>Send this estimate to {project.creator_email || "the client email on the project"}? This emails the estimate. No Square invoice is created yet.</p>
                  <button type="button" className="rz-admin-pill accent" onClick={() => void saveAndSend()}>Confirm send</button>
                  <button type="button" className="rz-admin-pill quiet" onClick={() => setConfirmSend(false)}>Cancel</button>
                </div>
              )}
            </>
          )}
        </section>
        <section className="rz-admin-card">
          <h2>Drive folder</h2>
          <p>{project.drive_folder_id ? "A folder is attached." : "No folder attached yet."}</p>
          {project.drive_folder_id && <p>Client access: Access unverified</p>}
          <label>Search Drive folders
            <span className="rz-admin-search">
              <input value={folderQuery} onChange={(e) => setFolderQuery(e.target.value)} />
              <button type="button" className="rz-admin-pill quiet" onClick={() => void searchFolders()}>Search</button>
            </span>
          </label>
          {folders.map((folder) => (
            <div key={folder.id} className="rz-admin-folder">
              <span>{folder.name}</span>
              <button type="button" className="rz-admin-pill quiet" onClick={() => void attach(folder.id)}>Attach folder</button>
            </div>
          ))}
          <button type="button" className="rz-admin-pill quiet" onClick={() => preview ? setNote("Drive refreshed in preview.") : supabase.functions.invoke("google-drive-sync", { body: { release_id: id } }).then(() => load())}>Refresh Drive</button>
          <label className="rz-email-toggle">
            <input type="checkbox" checked={Boolean(project.email_notifications_enabled)} onChange={(e) => {
              setProject({ ...project, email_notifications_enabled: e.target.checked });
              if (!preview) void supabase.rpc("rz_set_project_email" as never, { p_release: id, p_enabled: e.target.checked } as never);
            }} />
            <span>Email this client about workspace updates</span>
          </label>
        </section>
      </div>
      <section className="rz-admin-card">
        <h2>Roadmap and deadlines</h2>
        <button type="button" className="rz-admin-pill quiet" onClick={() => setDatesOpen((v) => !v)}>{datesOpen ? "Hide dates" : "Edit dates"}</button>
        {datesOpen && (
        <div className="rz-phase-list">
          {phases.map((phase) => (
            <article key={phase.id} className="rz-phase-item">
              <label>Phase<input value={phase.title} onChange={(e) => setPhases((rows) => rows.map((row) => row.id === phase.id ? { ...row, title: e.target.value } : row))} /></label>
              <label>Deadline<input type="date" value={phase.due_on || ""} onChange={(e) => setPhases((rows) => rows.map((row) => row.id === phase.id ? { ...row, due_on: e.target.value } : row))} /></label>
              <label>Status
                <select value={phase.status} onChange={(e) => setPhases((rows) => rows.map((row) => row.id === phase.id ? { ...row, status: e.target.value } : row))}>
                  {["upcoming", "in_progress", "done"].map((status) => <option key={status} value={status}>{readableStatus(status)}</option>)}
                </select>
              </label>
              <button type="button" className="rz-admin-pill quiet" onClick={() => void savePhase(phases.find((row) => row.id === phase.id) || phase)}>Save</button>
            </article>
          ))}
        </div>
        )}
        {!datesOpen && phases.map((phase) => <p key={phase.id}>{phase.title} · {fmtDay(phase.due_on)} · {readableStatus(phase.status)}</p>)}
      </section>
      <WorkspaceFiles
        files={files}
        team
        preview={preview}
        onOpen={() => setNote("Open a file from the client workspace.")}
        onToggle={(file, audience) => {
          setFiles((rows) => rows.map((row) => row.id === file.id ? { ...row, audience } : row));
          if (!preview) {
            void supabase.rpc("rz_set_file_audience" as never, { p_release: id, p_file: file.id, p_audience: audience } as never);
            if (audience === "team_and_client") void supabase.functions.invoke("google-drive-workspace-files", { body: { release_id: id, action: "share", row_id: file.id } });
            // Hiding a file or folder also drops the client's Drive reader grant.
            else void supabase.functions.invoke("google-drive-workspace-files", { body: { release_id: id, action: "revoke", row_id: file.id } });
          }
        }}
      />
      <div className="rz-admin-grid">
        <section className="rz-admin-card">
          <h2>Updates</h2>
          {updates.map((row) => <p key={row.id}>{row.body}</p>)}
          <AdminQuickTools releaseId={id} preview={preview} onNote={setNote} kind="update" />
        </section>
        <section className="rz-admin-card">
          <h2>Deliverables</h2>
          {deliverables.map((row) => <p key={row.id}>{row.title} · {readableStatus(row.status)}</p>)}
          <AdminQuickTools releaseId={id} preview={preview} onNote={setNote} kind="deliverable" />
        </section>
      </div>
      <section className="rz-admin-card">
        <h2>Calls</h2>
        {calls.length === 0 && <p>No calls booked yet.</p>}
        {calls.map((call) => (
          <p key={call.booking_id}>{new Date(call.slot_start).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}{call.meet_url ? " · Meet link ready" : ""}</p>
        ))}
      </section>
    </div>
  );
}

function AdminQuickTools({ releaseId, preview, onNote, kind }: { releaseId: string; preview: boolean; onNote: (note: string) => void; kind: "update" | "deliverable" }) {
  const [text, setText] = useState("");
  return (
    <div className="rz-admin-strip">
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={kind === "update" ? "Update for the client" : "Deliverable title"} />
      <button type="button" className="rz-admin-pill quiet" onClick={() => {
        if (preview) { onNote(kind === "update" ? "Update posted in preview." : "Deliverable posted in preview."); return; }
        if (kind === "update") void supabase.rpc("rz_post_update" as never, { p_release: releaseId, p_body: text } as never).then(() => onNote("Update posted."));
        else void supabase.rpc("rz_post_deliverable" as never, { p_release: releaseId, p_title: text, p_kind: "file", p_path: "", p_note: "" } as never).then(() => onNote("Deliverable posted."));
      }}>{kind === "update" ? "Post update" : "Post deliverable"}</button>
    </div>
  );
}
