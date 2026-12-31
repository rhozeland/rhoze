// Rhoze calls this with the same signed token after export.
// Returns 10 minute download links for ticked files the owner can see, plus that owner's projects.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { verifyHandoff } from "../_shared/handoff-contract.ts";
import { clientVisibleAudience, isStoragePath, pathInProject } from "../_shared/handoff-hmac.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const FILE_LIMIT = 40;
const FILE_MAX_BYTES = 200 * 1024 * 1024;
const SIGNED_SECONDS = 10 * 60;
const GATEWAY = "https://connector-gateway.lovable.dev/google_drive/drive/v3";

function driveHeaders() {
  return {
    Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
    "X-Connection-Api-Key": Deno.env.get("GOOGLE_DRIVE_API_KEY") || "",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = new URL(req.url);
  const posted = req.method === "POST" ? await req.json().catch(() => ({})) as { token?: string } : {};
  const token = url.searchParams.get("token") || posted.token || "";
  const secret = Deno.env.get("RHOZEOS_HANDOFF_SECRET") || "";
  const claims = secret ? await verifyHandoff(secret, token) : null;
  if (!claims) return json({ error: "token_expired" }, 401);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: row } = await sb.from("rz_handoffs").select("id,release_id,user_id,snapshot,snapshot_hash,status,expires_at").eq("id", claims.handoff_id).maybeSingle();
  if (!row || row.snapshot_hash !== claims.snapshot_hash || row.user_id !== claims.sub) return json({ error: "validation" }, 400);
  // Export already marked the row used. Files still need the same unexpired token.
  if (!["issued", "used", "imported"].includes(row.status) || new Date(row.expires_at).getTime() < Date.now()) {
    return json({ error: "token_expired" }, 401);
  }

  const snapshot = row.snapshot as {
    source_ref?: string;
    project?: { title?: string; summary?: string; cover_url?: string | null; video_url?: string | null; cover_fallback?: boolean };
    files?: { id?: string; name?: string; kind?: string }[];
  };
  const ticked = new Set((snapshot.files || []).map((file) => String(file.id || "")).filter(Boolean));
  const { data: stored } = await sb.from("rz_files").select("id,name,kind,storage_path,size_bytes,audience,drive_file_id,web_view_link,mime_type").eq("release_id", row.release_id);
  const visible = (stored || []).filter((file) => ticked.has(file.id) && clientVisibleAudience(file.audience)).slice(0, FILE_LIMIT);

  const { data: release } = await sb.from("releases").select("id,drive_folder_id").eq("id", row.release_id).maybeSingle();
  const folderId = release?.drive_folder_id || "";
  const lovable = Deno.env.get("LOVABLE_API_KEY");
  const driveKey = Deno.env.get("GOOGLE_DRIVE_API_KEY");

  const files = [];
  for (const file of visible) {
    const size = Number(file.size_bytes) || 0;
    const tooBig = size > FILE_MAX_BYTES;
    let signedUrl = "";
    if (!tooBig && isStoragePath(file.storage_path) && pathInProject(file.storage_path, row.release_id)) {
      const signed = await sb.storage.from("rz-files").createSignedUrl(file.storage_path, SIGNED_SECONDS);
      signedUrl = signed.data?.signedUrl || "";
    } else if (!tooBig && file.drive_file_id && lovable && driveKey && folderId) {
      // Copy Drive bytes into this project's folder, then sign that object. The Drive key never leaves the server.
      const meta = await fetch(`${GATEWAY}/files/${file.drive_file_id}?fields=id,parents,name,mimeType,size`, { headers: driveHeaders() });
      const info = await meta.json().catch(() => ({} as { parents?: string[]; mimeType?: string; size?: string }));
      const driveSize = Number(info.size) || size;
      if (meta.ok && (info.parents || []).includes(folderId) && driveSize <= FILE_MAX_BYTES) {
        const media = await fetch(`${GATEWAY}/files/${file.drive_file_id}?alt=media`, { headers: driveHeaders() });
        if (media.ok) {
          const bytes = new Uint8Array(await media.arrayBuffer());
          if (bytes.byteLength <= FILE_MAX_BYTES) {
            const path = `${row.release_id}/handoff-${file.id}`;
            await sb.storage.from("rz-files").upload(path, bytes, { contentType: info.mimeType || file.mime_type || "application/octet-stream", upsert: true });
            const signed = await sb.storage.from("rz-files").createSignedUrl(path, SIGNED_SECONDS);
            signedUrl = signed.data?.signedUrl || "";
          }
        }
      }
    }
    files.push({
      id: file.id,
      name: file.name || "File",
      kind: file.kind || "file",
      size: size || null,
      url: signedUrl || null,
      open_on_rhozeland: !signedUrl,
    });
  }

  // Only this owner's projects. Titles and covers, never payroll or another account.
  const { data: owned } = await sb.from("releases").select("id,title,cover_url,status,kind").eq("user_id", row.user_id).order("created_at", { ascending: false }).limit(40);
  const projects = (owned || []).map((project) => ({
    id: project.id,
    title: project.title || "Project",
    cover_url: project.cover_url && /^https:\/\//i.test(project.cover_url) ? project.cover_url : null,
    status: project.status,
    kind: project.kind,
    current: project.id === row.release_id,
  }));

  return json({
    handoff_id: row.id,
    source_ref: snapshot.source_ref || row.release_id,
    project: snapshot.project || null,
    files,
    projects,
  });
});
