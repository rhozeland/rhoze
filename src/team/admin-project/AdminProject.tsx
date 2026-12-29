// Team view of one client workspace. Same facts the client sees, plus team-only tools.
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { formatCad } from "@/create/client-access";
import ClientWorkspace from "@/create/client-workspace";
import WorkspaceFiles, { type BrowseRow } from "@/create/WorkspaceFiles";
import { ADMIN_PREVIEW, ADMIN_PREVIEW_ESTIMATE, ADMIN_PREVIEW_FILES, ADMIN_PREVIEW_PHASES } from "./preview-model";
import "./admin-project.css";

type Phase = { id: string; title: string; due_on: string | null; status: string; position: number };
type Estimate = { id: string; scope: string; price_cents: number; status: string; valid_until?: string | null };
type Invoice = { id: string; amount_cents: number; status: string; public_url: string | null };

export default function AdminProject() {
  const { id = "" } = useParams();
  const preview = import.meta.env.DEV && (id === "preview" || (typeof window !== "undefined" && window.location.hash.includes("preview=1")));
  const [project, setProject] = useState<any>(preview ? ADMIN_PREVIEW : null);
  const [estimate, setEstimate] = useState<Estimate | null>(preview ? ADMIN_PREVIEW_ESTIMATE : null);
  const [invoice, setInvoice] = useState<Invoice | null>(preview ? null : null);
  const [phases, setPhases] = useState<Phase[]>(preview ? ADMIN_PREVIEW_PHASES : []);
  const [files, setFiles] = useState<BrowseRow[]>(preview ? ADMIN_PREVIEW_FILES : []);
  const [scope, setScope] = useState(preview ? ADMIN_PREVIEW_ESTIMATE.scope : "");
  const [price, setPrice] = useState(preview ? "2500" : "");
  const [validUntil, setValidUntil] = useState(preview ? "2027-01-15" : "");
  const [folderQuery, setFolderQuery] = useState("");
  const [folders, setFolders] = useState<{ id: string; name: string }[]>([]);
  const [note, setNote] = useState("");
  const [asClient, setAsClient] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);

  const load = async () => {
    if (preview || !id) return;
    const [{ data: release }, { data: estimates }, { data: invoices }, { data: phaseRows }, listed] = await Promise.all([
      supabase.from("releases").select("id,title,creator_name,creator_email,client_status,assigned_to,priority,email_notifications_enabled,drive_folder_id").eq("id", id).maybeSingle(),
      supabase.from("rz_proposals" as never).select("id,scope,price_cents,status,valid_until").eq("release_id", id).order("created_at", { ascending: false }).limit(1),
      supabase.from("rz_invoices" as never).select("id,amount_cents,status,public_url").eq("release_id", id).order("created_at", { ascending: false }).limit(1),
      supabase.from("rz_phases" as never).select("id,title,due_on,status,position").eq("release_id", id).order("position"),
      supabase.functions.invoke("google-drive-workspace-files", { body: { release_id: id, action: "list" } }),
    ]);
    if (release) setProject(release);
    const row = (estimates as Estimate[] | null)?.[0] || null;
    setEstimate(row);
    if (row) { setScope(row.scope); setPrice(String((row.price_cents || 0) / 100)); setValidUntil(row.valid_until || ""); }
    setInvoice(((invoices as Invoice[] | null) || [])[0] || null);
    setPhases((phaseRows as Phase[]) || []);
    setFiles(((listed.data?.stored || listed.data?.files || []) as BrowseRow[]));
  };

  useEffect(() => { void load(); }, [id, preview]);

  const saveAndSend = async () => {
    if (preview) { setEstimate({ id: "est1", scope, price_cents: Math.round(Number(price) * 100), status: "sent", valid_until: validUntil }); setConfirmSend(false); setNote("Estimate sent in preview."); return; }
    const cents = Math.round(Number(price) * 100);
    const saved = await supabase.rpc("rz_save_estimate" as never, { p_release: id, p_scope: scope, p_price_cents: cents, p_line_items: [], p_valid_until: validUntil || null, p_roadmap: [] } as never);
    if (saved.error || !saved.data) { setNote("The estimate did not save."); return; }
    const sent = await supabase.rpc("rz_send_estimate" as never, { p_release: id, p_estimate: saved.data } as never);
    setNote(sent.error ? "The estimate did not send." : "Estimate sent. No invoice yet.");
    setConfirmSend(false);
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
      <div className="rz-admin-strip">
        <a href="#/projects?tab=pipeline">Projects</a>
        <h1>{project.title || "Project"}</h1>
        <span>{project.client_status}</span>
        <button type="button" className="rz-admin-pill accent" onClick={() => setAsClient(true)}>Preview as client</button>
        <a className="rz-admin-pill quiet" href={`/workspace/${project.id}`}>Open client workspace</a>
      </div>
      {note && <p>{note}</p>}
      <div className="rz-admin-grid">
        <section className="rz-admin-card">
          <h2>Estimate</h2>
          <p>Status: {estimate?.status || "none"} · <span className="rz-admin-amount">{formatCad(estimate?.price_cents || 0)}</span></p>
          <p>Approval: {estimate?.status === "accepted" ? "Approved" : estimate?.status === "revision_requested" ? "Changes requested" : "Waiting"}</p>
          <p>Payment: {invoice ? `${invoice.status} · ${formatCad(invoice.amount_cents)}` : "No invoice until approval"}</p>
          {invoice?.public_url && <a href={invoice.public_url}>Square invoice</a>}
          <textarea value={scope} onChange={(e) => setScope(e.target.value)} rows={5} aria-label="Estimate scope" />
          <input value={price} onChange={(e) => setPrice(e.target.value)} aria-label="Full price in CAD" placeholder="Full price in CAD" />
          <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} aria-label="Valid until" />
          {!confirmSend ? (
            <button type="button" className="rz-admin-pill" onClick={() => setConfirmSend(true)}>Send estimate</button>
          ) : (
            <div>
              <p>Send this estimate to {project.creator_email || "the client email on the project"}? No Square invoice is created yet.</p>
              <button type="button" className="rz-admin-pill accent" onClick={() => void saveAndSend()}>Confirm send</button>
              <button type="button" className="rz-admin-pill quiet" onClick={() => setConfirmSend(false)}>Cancel</button>
            </div>
          )}
        </section>
        <section className="rz-admin-card">
          <h2>Drive folder</h2>
          <p>{project.drive_folder_id ? "A folder is attached." : "No folder attached yet."}</p>
          <input value={folderQuery} onChange={(e) => setFolderQuery(e.target.value)} placeholder="Search Drive folders" aria-label="Search Drive folders" />
          <button type="button" className="rz-admin-pill quiet" onClick={() => void searchFolders()}>Search folders</button>
          {folders.map((folder) => (
            <button key={folder.id} type="button" className="rz-admin-pill quiet" onClick={() => void attach(folder.id)}>{folder.name}</button>
          ))}
          <button type="button" className="rz-admin-pill quiet" onClick={() => preview ? setNote("Drive refreshed in preview.") : supabase.functions.invoke("google-drive-sync", { body: { release_id: id } }).then(() => load())}>Refresh Drive</button>
          <label>
            <input type="checkbox" checked={Boolean(project.email_notifications_enabled)} onChange={(e) => {
              setProject({ ...project, email_notifications_enabled: e.target.checked });
              if (!preview) void supabase.rpc("rz_set_project_email" as never, { p_release: id, p_enabled: e.target.checked } as never);
            }} />
            Email this client
          </label>
        </section>
      </div>
      <section className="rz-admin-card">
        <h2>Roadmap and deadlines</h2>
        {phases.map((phase) => (
          <div key={phase.id} className="rz-admin-strip">
            <input value={phase.title} onChange={(e) => setPhases((rows) => rows.map((row) => row.id === phase.id ? { ...row, title: e.target.value } : row))} />
            <input type="date" value={phase.due_on || ""} onChange={(e) => setPhases((rows) => rows.map((row) => row.id === phase.id ? { ...row, due_on: e.target.value } : row))} />
            <select value={phase.status} onChange={(e) => setPhases((rows) => rows.map((row) => row.id === phase.id ? { ...row, status: e.target.value } : row))}>
              {["upcoming", "in_progress", "done"].map((status) => <option key={status}>{status}</option>)}
            </select>
            <button type="button" className="rz-admin-pill quiet" onClick={() => void savePhase(phases.find((row) => row.id === phase.id) || phase)}>Save</button>
          </div>
        ))}
      </section>
      <WorkspaceFiles
        files={files}
        team
        preview={preview}
        onOpen={() => setNote("Open a file from the client workspace.")}
        onToggle={(file, audience) => {
          setFiles((rows) => rows.map((row) => row.id === file.id ? { ...row, audience } : row));
          if (!preview) void supabase.rpc("rz_set_file_audience" as never, { p_release: id, p_file: file.id, p_audience: audience } as never);
        }}
      />
      <section className="rz-admin-card">
        <h2>Updates, deliverables, and calls</h2>
        <p>Post from here, or open the shared workspace for messages and booking.</p>
        <AdminQuickTools releaseId={id} preview={preview} onNote={setNote} />
      </section>
    </div>
  );
}

function AdminQuickTools({ releaseId, preview, onNote }: { releaseId: string; preview: boolean; onNote: (note: string) => void }) {
  const [update, setUpdate] = useState("");
  const [deliverable, setDeliverable] = useState("");
  return (
    <div className="rz-admin-strip">
      <input value={update} onChange={(e) => setUpdate(e.target.value)} placeholder="Update for the client" />
      <button type="button" className="rz-admin-pill quiet" onClick={() => {
        if (preview) { onNote("Update posted in preview."); return; }
        void supabase.rpc("rz_post_update" as never, { p_release: releaseId, p_body: update } as never).then(() => onNote("Update posted."));
      }}>Post update</button>
      <input value={deliverable} onChange={(e) => setDeliverable(e.target.value)} placeholder="Deliverable title" />
      <button type="button" className="rz-admin-pill quiet" onClick={() => {
        if (preview) { onNote("Deliverable posted in preview."); return; }
        void supabase.rpc("rz_post_deliverable" as never, { p_release: releaseId, p_title: deliverable, p_kind: "file", p_path: "", p_note: "" } as never).then(() => onNote("Deliverable posted."));
      }}>Post deliverable</button>
    </div>
  );
}
