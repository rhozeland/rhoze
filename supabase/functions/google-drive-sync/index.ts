// Walks a project's Drive folder and stores file rows. Team or cron may run it.
// Clients never pass a folder id. Bytes are not copied here.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { cronRequestAllowed, cronVaultAllowed } from "../_shared/cron-auth.ts";
import { cleanDriveId, folderFromProject } from "../_shared/drive-scope.ts";
import { defaultAttachAudience } from "../_shared/file-access.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const GATEWAY = "https://connector-gateway.lovable.dev/google_drive/drive/v3";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function driveHeaders() {
  return {
    Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
    "X-Connection-Api-Key": Deno.env.get("GOOGLE_DRIVE_API_KEY") || "",
  };
}

type DriveFile = { id: string; name: string; mimeType: string; webViewLink?: string; thumbnailLink?: string; modifiedTime?: string; size?: string; parents?: string[] };

async function listChildren(folderId: string) {
  const files: DriveFile[] = [];
  let pageToken = "";
  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false`,
      fields: "nextPageToken, files(id,name,mimeType,webViewLink,thumbnailLink,modifiedTime,size,parents)",
      pageSize: "100",
      pageToken,
    });
    const res = await fetch(`${GATEWAY}/files?${params}`, { headers: driveHeaders() });
    const data = await res.json().catch(() => ({ files: [] }));
    files.push(...(data.files || []));
    pageToken = data.nextPageToken || "";
  } while (pageToken);
  return files;
}

async function walk(folderId: string, prefix: string, depth: number, out: { file: DriveFile; parent: string; path: string }[]) {
  if (depth > 4) return;
  const children = await listChildren(folderId);
  for (const file of children) {
    const path = prefix ? `${prefix}/${file.name}` : file.name;
    out.push({ file, parent: folderId, path });
    if (file.mimeType === "application/vnd.google-apps.folder") await walk(file.id, path, depth + 1, out);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = req.headers.get("Authorization") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, service);
  const cronHeader = req.headers.get("x-cron-secret");
  // Env match still works when the owner can set it. Vault is the live source of truth.
  let cron = cronRequestAllowed({
    secretHeader: cronHeader,
    expectedSecret: Deno.env.get("WORKSPACE_CRON_SECRET") || "",
    authorization: auth,
    serviceRole: service,
  });
  if (!cron) cron = await cronVaultAllowed(admin, cronHeader);
  let team = cron;
  let userId = "";
  if (!cron) {
    if (!auth.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "unauthorized" }, 401);
    userId = user.id;
    const check = await admin.rpc("is_team_member", { _user_id: user.id });
    team = Boolean(check.data);
    if (!team) return json({ error: "team only" }, 403);
  }

  const body = await req.json().catch(() => ({}));
  const releaseFilter = String(body.release_id || "");
  let query = admin.from("releases").select("id,drive_folder_id").eq("kind", "client").not("drive_folder_id", "is", null);
  if (releaseFilter) query = query.eq("id", releaseFilter);
  const { data: projects } = await query.limit(40);
  const lovable = Deno.env.get("LOVABLE_API_KEY");
  const driveKey = Deno.env.get("GOOGLE_DRIVE_API_KEY");
  if (!lovable || !driveKey) return json({ error: "Google Drive is not connected." }, 503);

  let synced = 0;
  for (const project of projects || []) {
    const folderId = folderFromProject(project);
    if (!folderId) continue;
    const { data: state } = await admin.from("rz_drive_sync_state").select("default_audience").eq("release_id", project.id).maybeSingle();
    const fallbackAudience = state?.default_audience === "team_and_client" ? "team_and_client" : defaultAttachAudience(true);
    const audience = fallbackAudience === "team_only" ? "team" : "team_and_client";
    try {
      const found: { file: DriveFile; parent: string; path: string }[] = [];
      await walk(folderId, "", 1, found);
      const seen = new Set<string>();
      for (const item of found) {
        seen.add(item.file.id);
        const isFolder = item.file.mimeType === "application/vnd.google-apps.folder";
        const { data: existing } = await admin.from("rz_files").select("id,audience").eq("release_id", project.id).eq("drive_file_id", item.file.id).maybeSingle();
        const row = {
          release_id: project.id,
          kind: isFolder ? "folder" : "drive",
          storage_path: `drive:${item.file.id}`,
          name: item.file.name,
          audience: existing?.audience || audience,
          uploaded_by: userId || null,
          drive_file_id: item.file.id,
          drive_parent_id: item.parent === folderId ? null : item.parent,
          relative_path: item.path,
          web_view_link: item.file.webViewLink || null,
          thumbnail_url: item.file.thumbnailLink || null,
          mime_type: item.file.mimeType,
          is_folder: isFolder,
          size_bytes: item.file.size ? Number(item.file.size) : null,
          modified_at: item.file.modifiedTime || null,
          deleted_at: null,
        };
        if (existing?.id) await admin.from("rz_files").update(row).eq("id", existing.id);
        else await admin.from("rz_files").insert(row);
      }
      const { data: stored } = await admin.from("rz_files").select("id,drive_file_id").eq("release_id", project.id).not("drive_file_id", "is", null);
      for (const row of stored || []) {
        if (row.drive_file_id && !seen.has(row.drive_file_id) && cleanDriveId(row.drive_file_id)) {
          await admin.from("rz_files").update({ deleted_at: new Date().toISOString() }).eq("id", row.id);
        }
      }
      await admin.from("rz_drive_sync_state").upsert({
        release_id: project.id,
        root_folder_id: folderId,
        last_synced_at: new Date().toISOString(),
        sync_status: "ok",
        last_error: null,
        default_audience: state?.default_audience || "team_only",
      });
      synced += 1;
    } catch (e) {
      await admin.from("rz_drive_sync_state").upsert({
        release_id: project.id,
        root_folder_id: folderId,
        last_synced_at: new Date().toISOString(),
        sync_status: "error",
        last_error: "Drive sync failed",
        default_audience: state?.default_audience || "team_only",
      });
    }
  }
  return json({ synced });
});
