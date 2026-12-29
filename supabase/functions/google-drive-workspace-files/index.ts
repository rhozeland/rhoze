// Lists, opens, or uploads files for one project. The folder comes from the release row.
// A client cannot pass a folder id or a file id.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { folderFromProject, rejectClientFolder } from "../_shared/drive-scope.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const GATEWAY = "https://connector-gateway.lovable.dev/google_drive/drive/v3";
const UPLOAD = "https://connector-gateway.lovable.dev/google_drive/upload/drive/v3";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function driveHeaders() {
  return {
    Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
    "X-Connection-Api-Key": Deno.env.get("GOOGLE_DRIVE_API_KEY") || "",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "unauthorized" }, 401);

  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  if (rejectClientFolder(body)) return json({ error: "Name the project, not a Drive folder or file." }, 400);
  const releaseId = String(body.release_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(releaseId)) return json({ error: "project required" }, 400);

  const { data: allowed } = await userClient.rpc("rz_release_reader", { _rid: releaseId });
  if (!allowed) return json({ error: "not allowed" }, 403);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: release } = await admin.from("releases").select("id,drive_folder_id,drive_folder_url").eq("id", releaseId).maybeSingle();
  const folderId = folderFromProject(release);
  const { data: stored } = await admin.from("rz_files").select("id,name,kind,storage_path,drive_file_id,web_view_link,mime_type,audience").eq("release_id", releaseId);

  const lovable = Deno.env.get("LOVABLE_API_KEY");
  const driveKey = Deno.env.get("GOOGLE_DRIVE_API_KEY");
  if (!lovable || !driveKey || !folderId) {
    return json({
      connected: Boolean(lovable && driveKey),
      folder_url: release?.drive_folder_url || null,
      files: stored || [],
      notice: !lovable || !driveKey
        ? "Google Drive is not connected. Enable the Lovable Google Drive connector and set GOOGLE_DRIVE_API_KEY. Project storage still works."
        : "This project does not have a Drive folder yet. Files in project storage still show here.",
    });
  }

  const action = String(body.action || "list");
  if (action === "list") {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: "files(id,name,mimeType,webViewLink,modifiedTime,size)",
      pageSize: "100",
      orderBy: "folder,name",
    });
    const res = await fetch(`${GATEWAY}/files?${params}`, { headers: driveHeaders() });
    const data = await res.json().catch(() => ({ files: [] }));
    if (!res.ok) return json({ connected: true, files: stored || [], notice: "Drive list failed. Project storage still works." });
    return json({ connected: true, folder_url: release?.drive_folder_url || null, files: data.files || [], stored: stored || [] });
  }

  if (action === "open") {
    // The browser names a stored row, not a Drive id. The server looks the Drive id up.
    const rowId = String(body.row_id || "");
    const row = (stored || []).find((f: { id: string }) => f.id === rowId);
    if (!row?.drive_file_id) return json({ error: "file not found" }, 404);
    const meta = await fetch(`${GATEWAY}/files/${row.drive_file_id}?fields=id,parents,webViewLink,name`, { headers: driveHeaders() });
    const file = await meta.json().catch(() => ({}));
    if (!meta.ok || !(file.parents || []).includes(folderId)) return json({ error: "file not in this project" }, 403);
    return json({ url: file.webViewLink || row.web_view_link });
  }

  if (action === "upload") {
    const name = String(body.name || "upload").slice(0, 180);
    const mime = String(body.mime || "application/octet-stream").slice(0, 120);
    const bytes = String(body.content_base64 || "");
    if (!bytes) return json({ error: "file required" }, 400);
    const bin = Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0));
    const meta = await fetch(`${GATEWAY}/files`, {
      method: "POST",
      headers: { ...driveHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ name, parents: [folderId] }),
    });
    const created = await meta.json().catch(() => ({}));
    if (!meta.ok || !created.id) return json({ error: "Drive upload failed" }, 502);
    await fetch(`${UPLOAD}/files/${created.id}?uploadType=media`, {
      method: "PATCH",
      headers: { ...driveHeaders(), "Content-Type": mime },
      body: bin,
    });
    const view = await fetch(`${GATEWAY}/files/${created.id}?fields=id,webViewLink,mimeType,name`, { headers: driveHeaders() });
    const file = await view.json().catch(() => created);
    const { data: row } = await admin.from("rz_files").insert({
      release_id: releaseId,
      kind: "reference",
      storage_path: `drive:${file.id}`,
      name: file.name || name,
      audience: "team_and_client",
      uploaded_by: user.id,
      drive_file_id: file.id,
      web_view_link: file.webViewLink || null,
      mime_type: file.mimeType || mime,
    }).select("id").single();
    return json({ id: row?.id, url: file.webViewLink || null });
  }

  return json({ error: "unknown action" }, 400);
});
