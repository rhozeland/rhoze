// Team only. Creates or links one Drive folder for a project.
// The parent folder comes from GOOGLE_DRIVE_PARENT_FOLDER_ID, never from the client.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { CLIENT_WORKSPACES_FOLDER, cleanDriveId, clientWorkspacesQuery } from "../_shared/drive-scope.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const GATEWAY = "https://connector-gateway.lovable.dev/google_drive/drive/v3";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function driveHeaders() {
  return {
    Authorization: `Bearer ${Deno.env.get("LOVABLE_API_KEY")}`,
    "X-Connection-Api-Key": Deno.env.get("GOOGLE_DRIVE_API_KEY") || "",
    "Content-Type": "application/json",
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return json({ error: "unauthorized" }, 401);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return json({ error: "unauthorized" }, 401);
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: team } = await admin.rpc("is_team_member", { _user_id: user.id });
  if (!team) return json({ error: "team only" }, 403);

  const body = await req.json().catch(() => ({}));
  const releaseId = String(body.release_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(releaseId)) return json({ error: "project required" }, 400);
  const { data: release } = await admin.from("releases").select("id,title,drive_folder_id,drive_folder_url").eq("id", releaseId).maybeSingle();
  if (!release) return json({ error: "project not found" }, 404);

  const lovable = Deno.env.get("LOVABLE_API_KEY");
  const driveKey = Deno.env.get("GOOGLE_DRIVE_API_KEY");
  if (!lovable || !driveKey) {
    return json({
      connected: false,
      error: "Google Drive is not connected. Enable the Lovable Google Drive connector and set GOOGLE_DRIVE_API_KEY. Files still work in project storage.",
      folder_id: release.drive_folder_id,
      folder_url: release.drive_folder_url,
    }, 200);
  }

  const action = body.action === "link" ? "link" : "create";
  if (action === "link") {
    const folderId = cleanDriveId(body.folder_id);
    if (!folderId) return json({ error: "Paste a Drive folder id" }, 400);
    const check = await fetch(`${GATEWAY}/files/${folderId}?fields=id,name,mimeType,webViewLink`, { headers: driveHeaders() });
    const meta = await check.json().catch(() => ({}));
    if (!check.ok || meta.mimeType !== "application/vnd.google-apps.folder") return json({ error: "That Drive folder could not be opened" }, 400);
    await admin.from("releases").update({ drive_folder_id: meta.id, drive_folder_url: meta.webViewLink || null }).eq("id", releaseId);
    // Existing folders start team-only. The team chooses what the client can see.
    await admin.from("rz_drive_sync_state").upsert({
      release_id: releaseId,
      root_folder_id: meta.id,
      sync_status: "pending",
      default_audience: "team_only",
    });
    return json({ connected: true, folder_id: meta.id, folder_url: meta.webViewLink || null, default_audience: "team_only" });
  }

  if (release.drive_folder_id) return json({ connected: true, folder_id: release.drive_folder_id, folder_url: release.drive_folder_url, reused: true });

  let parent = cleanDriveId(Deno.env.get("GOOGLE_DRIVE_PARENT_FOLDER_ID"));
  if (!parent) {
    // No parent id was set, so keep project folders in one private My Drive folder.
    const found = await fetch(`${GATEWAY}/files?${new URLSearchParams({ q: clientWorkspacesQuery(), fields: "files(id,name)", pageSize: "1" })}`, { headers: driveHeaders() });
    const listed = await found.json().catch(() => ({ files: [] }));
    parent = cleanDriveId(listed.files?.[0]?.id);
    if (!parent) {
      const madeParent = await fetch(`${GATEWAY}/files`, {
        method: "POST",
        headers: driveHeaders(),
        body: JSON.stringify({ name: CLIENT_WORKSPACES_FOLDER, mimeType: "application/vnd.google-apps.folder", parents: ["root"] }),
      });
      const created = await madeParent.json().catch(() => ({}));
      parent = cleanDriveId(created.id);
    }
  }
  if (!parent) return json({ connected: true, error: "Could not open the client workspaces folder." }, 502);

  const name = `${(release.title || "Project").slice(0, 80)}`;
  const made = await fetch(`${GATEWAY}/files`, {
    method: "POST",
    headers: driveHeaders(),
    body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", parents: [parent] }),
  });
  const folder = await made.json().catch(() => ({}));
  if (!made.ok || !folder.id) return json({ error: "Could not create the Drive folder" }, 502);
  const url = folder.webViewLink || `https://drive.google.com/drive/folders/${folder.id}`;
  await admin.from("releases").update({ drive_folder_id: folder.id, drive_folder_url: url }).eq("id", releaseId);
  await admin.from("rz_drive_sync_state").upsert({
    release_id: releaseId,
    root_folder_id: folder.id,
    sync_status: "pending",
    default_audience: "team_and_client",
  });
  return json({ connected: true, folder_id: folder.id, folder_url: url });
});
