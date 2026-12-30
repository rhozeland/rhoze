// Lists, opens, or uploads files for one project. The folder comes from the release row.
// A client cannot pass a folder id or a file id.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { folderFromProject, rejectClientFolder } from "../_shared/drive-scope.ts";
import { clientCanSeeFile, drivePreviewUrl, isStoragePath, MAX_UPLOAD_BYTES, pathInProject, shouldProxyDriveBytes, uploadTooLarge, visibleBrowseFiles, visibleFiles } from "../_shared/file-access.ts";
import { clientReaderPermissionId, drivePermissionDeletePath, drivePermissionsListPath, driveShareBody, driveShareGatewayPath, shouldRevokeDriveShare } from "../_shared/drive-share.ts";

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

/** Quiet, read-only share of one Drive item with the project email. */
async function shareDriveItem(fileId: string, email: string) {
  const path = driveShareGatewayPath(fileId);
  if (!path || !email.includes("@")) return false;
  const shared = await fetch(`${GATEWAY}${path}`, {
    method: "POST",
    headers: { ...driveHeaders(), "Content-Type": "application/json" },
    body: JSON.stringify(driveShareBody(email)),
  });
  return shared.ok;
}

/** Remove only this client's reader grant. Owner and team permissions stay. */
async function revokeDriveItem(fileId: string, email: string) {
  const listPath = drivePermissionsListPath(fileId);
  if (!listPath || !email.includes("@")) return;
  const listed = await fetch(`${GATEWAY}${listPath}`, { headers: driveHeaders() });
  const data = await listed.json().catch(() => ({}));
  const permissionId = clientReaderPermissionId(data.permissions, email);
  const deletePath = drivePermissionDeletePath(fileId, permissionId);
  if (!deletePath) return;
  await fetch(`${GATEWAY}${deletePath}`, { method: "DELETE", headers: driveHeaders() }).catch(() => null);
}

async function revokeProjectShares(admin: ReturnType<typeof createClient>, releaseId: string, email: string, driveIds?: string[]) {
  const { data: rows } = await admin.from("rz_files").select("drive_file_id").eq("release_id", releaseId);
  const ids = driveIds || (rows || []).map((row: { drive_file_id?: string | null }) => row.drive_file_id).filter(Boolean);
  for (const id of ids) await revokeDriveItem(String(id), email);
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

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: allowed } = await userClient.rpc("rz_release_reader", { _rid: releaseId });
  if (!allowed) {
    // A former client still has an email on the project. Drop their Drive grants, then refuse.
    const { data: lost } = await admin.from("releases").select("creator_email").eq("id", releaseId).maybeSingle();
    const email = String(lost?.creator_email || "");
    if (user.email && email && user.email.toLowerCase() === email.toLowerCase()) {
      await revokeProjectShares(admin, releaseId, email);
    }
    return json({ error: "not allowed" }, 403);
  }

  const { data: team } = await admin.rpc("is_team_member", { _user_id: user.id });
  const { data: release } = await admin.from("releases").select("id,drive_folder_id,drive_folder_url,creator_email").eq("id", releaseId).maybeSingle();
  const folderId = folderFromProject(release);
  const { data: storedRows } = await admin.from("rz_files").select("id,name,kind,storage_path,drive_file_id,drive_parent_id,relative_path,web_view_link,thumbnail_url,mime_type,audience,is_folder,size_bytes,modified_at,deleted_at").eq("release_id", releaseId);
  // Service role bypasses RLS, so the audience filter has to happen here.
  const stored = visibleFiles(storedRows, Boolean(team));

  const lovable = Deno.env.get("LOVABLE_API_KEY");
  const driveKey = Deno.env.get("GOOGLE_DRIVE_API_KEY");
  const action = String(body.action || "list");

  if (action === "open") {
    // Clients open a stored row. The server signs storage or copies Drive bytes into storage.
    const rowId = String(body.row_id || "");
    // Look in every stored row so a now-hidden file can still lose its Drive grant.
    const row = (storedRows || []).find((f: { id: string }) => f.id === rowId);
    if (!row) return json({ error: "file not found" }, 404);
    if (!team && shouldRevokeDriveShare({ audience: row.audience, clientHasAccess: true })) {
      const email = String(release?.creator_email || "");
      if (row.drive_file_id) await revokeDriveItem(row.drive_file_id, email);
      return json({ error: "file not found" }, 404);
    }
    if (!team && !clientCanSeeFile(row.audience, false)) return json({ error: "file not found" }, 404);
    if (isStoragePath(row.storage_path)) {
      // Admin signing skips storage RLS, so the path still has to live in this project.
      if (!pathInProject(row.storage_path, releaseId)) return json({ error: "file not in this project" }, 403);
      const signed = await admin.storage.from("rz-files").createSignedUrl(row.storage_path, 120);
      if (signed.data?.signedUrl) return json({ url: signed.data.signedUrl });
    }
    if (!row.drive_file_id || !lovable || !driveKey || !folderId) return json({ error: "This file is not ready to open." }, 404);
    const meta = await fetch(`${GATEWAY}/files/${row.drive_file_id}?fields=id,parents,name,mimeType,size,webViewLink`, { headers: driveHeaders() });
    const file = await meta.json().catch(() => ({}));
    const parents: string[] = file.parents || [];
    const inTree = parents.includes(folderId) || stored.some((item: { drive_file_id?: string | null }) => item.drive_file_id && parents.includes(item.drive_file_id));
    if (!meta.ok || !inTree) return json({ error: "file not in this project" }, 403);
    // Large videos stay on Drive. Copying them through this function would time out.
    if (!shouldProxyDriveBytes(file.mimeType || row.mime_type, Number(file.size || row.size_bytes || 0))) {
      const email = String(release?.creator_email || "");
      // Share this one file with the client email. The project folder itself stays unshared.
      if (email.includes("@") && clientCanSeeFile(row.audience, false)) {
        await shareDriveItem(row.drive_file_id, email);
      }
      return json({ url: drivePreviewUrl(row.drive_file_id), preview: true, shared_with: email || null });
    }
    const media = await fetch(`${GATEWAY}/files/${row.drive_file_id}?alt=media`, { headers: driveHeaders() });
    if (!media.ok) return json({ error: "This file is not ready to open." }, 502);
    const bytes = new Uint8Array(await media.arrayBuffer());
    if (bytes.byteLength > MAX_UPLOAD_BYTES) return json({ error: "This file is too large to open here." }, 413);
    const path = `${releaseId}/open-${row.id}`;
    await admin.storage.from("rz-files").upload(path, bytes, { contentType: file.mimeType || row.mime_type || "application/octet-stream", upsert: true });
    const signed = await admin.storage.from("rz-files").createSignedUrl(path, 120);
    if (!signed.data?.signedUrl) return json({ error: "This file is not ready to open." }, 502);
    return json({ url: signed.data.signedUrl });
  }

  if (!lovable || !driveKey || !folderId) {
    return json({
      connected: Boolean(lovable && driveKey),
      folder_url: team ? (release?.drive_folder_url || null) : null,
      files: stored,
      stored,
      // Clients never see connector setup text. Storage still lists the project files.
      notice: team && (!lovable || !driveKey)
        ? "Google Drive is not connected. Project storage still works."
        : null,
    });
  }

  if (action === "list") {
    const parent = body.parent_id ? String(body.parent_id) : null;
    const browsed = visibleBrowseFiles(stored, Boolean(team), parent);
    // Clients read stored rows only. Raw Drive folder files can include team-only work.
    if (!team) return json({ connected: true, folder_url: null, files: browsed, stored: browsed });
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: "files(id,name,mimeType,webViewLink,modifiedTime,size)",
      pageSize: "100",
      orderBy: "folder,name",
    });
    const res = await fetch(`${GATEWAY}/files?${params}`, { headers: driveHeaders() });
    const data = await res.json().catch(() => ({ files: [] }));
    if (!res.ok) return json({ connected: true, files: browsed, stored: browsed, notice: "Drive list failed. Project storage still works." });
    return json({ connected: true, folder_url: release?.drive_folder_url || null, files: browsed, stored: browsed, drive: data.files || [] });
  }

  if (action === "upload") {
    const name = String(body.name || "upload").slice(0, 180);
    const mime = String(body.mime || "application/octet-stream").slice(0, 120);
    const bytes = String(body.content_base64 || "");
    if (!bytes) return json({ error: "file required" }, 400);
    if (uploadTooLarge(bytes)) return json({ error: "Files must be under 15 MB." }, 413);
    const bin = Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0));
    if (bin.byteLength > MAX_UPLOAD_BYTES) return json({ error: "Files must be under 15 MB." }, 413);
    const meta = await fetch(`${GATEWAY}/files`, {
      method: "POST",
      headers: { ...driveHeaders(), "Content-Type": "application/json" },
      body: JSON.stringify({ name, parents: [folderId] }),
    });
    const created = await meta.json().catch(() => ({}));
    if (!meta.ok || !created.id) return json({ error: "Drive upload failed" }, 502);
    const media = await fetch(`${UPLOAD}/files/${created.id}?uploadType=media`, {
      method: "PATCH",
      headers: { ...driveHeaders(), "Content-Type": mime },
      body: bin,
    });
    // A failed media write must not leave a files row that points at an empty Drive object.
    if (!media.ok) return json({ error: "Drive upload failed" }, 502);
    const view = await fetch(`${GATEWAY}/files/${created.id}?fields=id,webViewLink,mimeType,name`, { headers: driveHeaders() });
    const file = await view.json().catch(() => created);
    const rowId = String(body.row_id || "");
    if (rowId) {
      // Only attach Drive ids to a row this caller is allowed to see on this project.
      const own = stored.find((f: { id: string }) => f.id === rowId);
      if (!own) return json({ error: "file not found" }, 404);
      await admin.from("rz_files").update({
        drive_file_id: file.id,
        web_view_link: file.webViewLink || null,
        mime_type: file.mimeType || mime,
      }).eq("id", rowId).eq("release_id", releaseId);
      return json({ id: rowId, url: null });
    }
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
    return json({ id: row?.id, url: null });
  }

  if (action === "share" && team) {
    // Team chose to show this file or folder. Share only that Drive item with the client email.
    const rowId = String(body.row_id || "");
    const row = stored.find((f: { id: string }) => f.id === rowId);
    if (!row?.drive_file_id) return json({ error: "file not found" }, 404);
    const { data: project } = await admin.from("releases").select("creator_email,drive_folder_id").eq("id", releaseId).maybeSingle();
    if (row.drive_file_id === project?.drive_folder_id) return json({ error: "Share a folder the team marked, not the whole project root." }, 400);
    const email = String(project?.creator_email || "");
    if (!email.includes("@")) return json({ error: "The project needs a client email before Drive can share." }, 400);
    const shared = await shareDriveItem(row.drive_file_id, email);
    if (!shared) return json({ error: "Drive could not share that item." }, 502);
    return json({ shared: true });
  }

  if (action === "revoke" && team) {
    // Team hid the file, or the folder went back to team-only. Drop the client reader grant.
    const rowId = String(body.row_id || "");
    const row = (storedRows || []).find((f: { id: string }) => f.id === rowId);
    if (!row?.drive_file_id) return json({ error: "file not found" }, 404);
    const email = String(release?.creator_email || "");
    const ids = [row.drive_file_id];
    if (row.is_folder) {
      for (const child of storedRows || []) {
        if (child.drive_file_id && (child.drive_parent_id === row.drive_file_id || String(child.relative_path || "").startsWith(`${row.relative_path || row.name || ""}/`))) {
          ids.push(child.drive_file_id);
        }
      }
    }
    await revokeProjectShares(admin, releaseId, email, ids);
    return json({ revoked: true });
  }

  return json({ error: "unknown action" }, 400);
});
