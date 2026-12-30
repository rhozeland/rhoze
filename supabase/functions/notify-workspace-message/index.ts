// Emails the other side after a workspace message. Failures never block the chat.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendCollabEmail } from "../_shared/collab-email.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = req.headers.get("Authorization") || "";
  const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "unauthorized" }, 401);
  const body = await req.json().catch(() => ({}));
  const releaseId = String(body.release_id || "");
  const messageId = String(body.message_id || "");
  if (!/^[0-9a-f-]{36}$/i.test(releaseId) || !/^[0-9a-f-]{36}$/i.test(messageId)) return json({ error: "message required" }, 400);
  const { data: allowed } = await userClient.rpc("rz_release_reader", { _rid: releaseId });
  if (!allowed) return json({ error: "not allowed" }, 403);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // The email is only for a message that belongs to this project and this sender.
  const { data: message } = await admin.from("rz_messages").select("id,release_id,author_id").eq("id", messageId).maybeSingle();
  if (!message || message.release_id !== releaseId || message.author_id !== user.id) return json({ error: "not allowed" }, 403);

  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const recent = await admin.from("rz_messages").select("id", { count: "exact", head: true }).eq("release_id", releaseId).eq("author_id", user.id).gte("created_at", since);
  // A burst of messages still saves. Email to the team inbox stops after a handful.
  if ((recent.count || 0) > 5) return json({ emailed: false, via: "rate_limited" });

  const { data: release } = await admin.from("releases").select("id,title,user_id,creator_email,email_notifications_enabled").eq("id", releaseId).maybeSingle();
  if (!release) return json({ error: "not found" }, 404);
  const fromClient = release.user_id === user.id;
  // Client mail stays off until the team turns it on for that project.
  if (!fromClient && !release.email_notifications_enabled) return json({ emailed: false, via: "project_off" });
  const to = fromClient ? "collab@rhozeland.com" : String(release.creator_email || "");
  const line = fromClient
    ? `A client wrote on ${release.title || "a project"}. Open the workspace to reply.`
    : `Rhozeland sent a message on ${release.title || "your project"}.`;
  const result = await sendCollabEmail({
    to,
    subject: `${release.title || "Project"}: new message`,
    text: line,
    idempotencyKey: `rz-msg-${messageId}`,
  });
  return json({ emailed: result.ok, via: result.via, error: result.ok ? null : result.error });
});
