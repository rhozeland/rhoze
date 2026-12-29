import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const ANON = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const auth = req.headers.get("Authorization") ?? "";
    const token = auth.replace("Bearer ", "");
    if (!token) return json({ error: "Unauthorized" }, 401);

    const userClient = createClient(SUPABASE_URL, ANON, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE);
    const { data: isAdmin } = await admin.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (!isAdmin) return json({ error: "Forbidden — admin only" }, 403);

    const body = await req.json().catch(() => ({}));
    const targetId = String(body.user_id ?? "").trim();
    if (!targetId) return json({ error: "user_id required" }, 400);
    if (targetId === userData.user.id) return json({ error: "You cannot delete your own account" }, 400);

    // Best-effort cleanup of related rows that lack FK cascades.
    // 1) Delete rows owned by the user via user_id (NOT NULL FKs / personal data).
    const { data: finance } = await userClient.rpc("has_finance_access");
    const { count: stubCount } = await admin.from("pay_stubs").select("id", { count: "exact", head: true }).eq("user_id", targetId);
    if ((stubCount ?? 0) > 0 && !finance) {
      return json({ error: "Payroll records stay. A finance owner must remove this person." }, 403);
    }

    const userIdTables = [
      "user_roles",
      "project_clients",
      "project_allocations",
      "doc_completions",
      "profile_employment_history",
      "team_availability",
      "team_invites",
      "timesheets",
      "subscriptions",
    ];
    // Pay stubs stay unless a finance owner is removing the person.
    if (finance) userIdTables.push("pay_stubs");
    for (const t of userIdTables) {
      await admin.from(t).delete().eq("user_id", targetId);
    }

    // 2) Delete rows on tables where the owning column is NOT NULL.
    await admin.from("tasks").delete().eq("owner_id", targetId);
    await admin.from("credit_requests").delete().eq("requested_by", targetId);

    // 3) Null out audit / ownership references on shared business data so
    //    we keep the records but drop the link to the deleted user.
    const nullOuts: Array<[string, string]> = [
      ["activities", "owner_id"],
      ["contacts", "owner_id"],
      ["deals", "owner_id"],
      ["messages", "author_id"],
      ["tasks", "assigned_to"],
      ["task_activity", "actor_id"],
      ["credit_requests", "decided_by"],
      ["projects", "owner_id"],
      ["docs", "created_by"],
      ["referral_codes", "created_by"],
      ["rhoze_airdrops", "created_by"],
      ["rhoze_ledger", "created_by"],
      ["profile_employment_history", "created_by"],
      ["project_allocations", "created_by"],
      ["project_line_items", "created_by"],
      ["project_milestones", "created_by"],
    ];
    for (const [t, col] of nullOuts) {
      await admin.from(t).update({ [col]: null }).eq(col, targetId);
    }

    await admin.from("profiles").delete().eq("id", targetId);

    const { error: delErr } = await admin.auth.admin.deleteUser(targetId);
    if (delErr) return json({ error: delErr.message }, 500);

    return json({ ok: true });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}