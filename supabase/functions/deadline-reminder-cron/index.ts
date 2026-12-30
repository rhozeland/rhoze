// Daily reminders for both sides. In-app notes always write. Email follows the kill switch.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendCollabEmail } from "../_shared/collab-email.ts";
import { cronRequestAllowed, cronVaultAllowed } from "../_shared/cron-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = req.headers.get("Authorization") || "";
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, service);
  const cronHeader = req.headers.get("x-cron-secret");
  // Same cron check as Drive sync. Blank secrets never authorize the job.
  let cron = cronRequestAllowed({
    secretHeader: cronHeader,
    expectedSecret: Deno.env.get("WORKSPACE_CRON_SECRET") || "",
    authorization: auth,
    serviceRole: service,
  });
  if (!cron) cron = await cronVaultAllowed(admin, cronHeader);
  if (!cron) {
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "unauthorized" }, 401);
    const adminCheck = createClient(Deno.env.get("SUPABASE_URL")!, service);
    const { data: team } = await adminCheck.rpc("is_team_member", { _user_id: user.id });
    if (!team) return json({ error: "team only" }, 403);
  }

  const reminded = await admin.rpc("rz_deadline_reminders");
  const until = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const { data: phases } = await admin.from("rz_phases").select("release_id,title,due_on,status").gte("due_on", today).lte("due_on", until);
  let emailed = 0;
  for (const phase of phases || []) {
    const { data: release } = await admin.from("releases").select("id,title,creator_email,email_notifications_enabled,kind").eq("id", phase.release_id).maybeSingle();
    if (!release || release.kind !== "client" || !release.email_notifications_enabled || !release.creator_email) continue;
    const result = await sendCollabEmail({
      to: release.creator_email,
      subject: `${release.title || "Project"}: ${phase.title} is due soon`,
      text: `${phase.title} is due on ${phase.due_on}. Open the workspace to see the plan.`,
      idempotencyKey: `deadline-${phase.release_id}-${phase.due_on}-${phase.title}`,
    });
    if (result.ok && result.via !== "blocked") emailed += 1;
  }
  return json({ reminded: reminded.data ?? 0, emailed });
});
