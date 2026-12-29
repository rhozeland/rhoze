// Client approves a sent estimate. Square order and invoice are created only here.
// The browser never sends the amount. Tests must not call live Square.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { canApproveEstimate } from "../_shared/estimate-flow.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Sign in required" }, 401);
    const body = await req.json().catch(() => ({}));
    const releaseId = String(body.release_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(releaseId)) return json({ error: "project required" }, 400);

    const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: release } = await sb.from("releases").select("id,user_id,client_status").eq("id", releaseId).maybeSingle();
    if (!release) return json({ error: "Project not found" }, 404);
    const { data: estimate } = await sb.from("rz_proposals").select("id,status,price_cents,valid_until").eq("release_id", releaseId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (!canApproveEstimate({ owner: release.user_id === user.id, status: estimate?.status, validUntil: estimate?.valid_until })) {
      return json({ error: "This estimate cannot be approved" }, 403);
    }

    const approved = await userClient.rpc("rz_approve_estimate", { p_release: releaseId });
    if (approved.error) return json({ error: approved.error.message || "The estimate did not approve" }, 400);

    // Invoice amount comes from the stored estimate, never from the request body.
    const invoice = await fetch(`${url}/functions/v1/square-create-invoice`, {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": "application/json" },
      body: JSON.stringify({ release_id: releaseId }),
    });
    const created = await invoice.json().catch(() => ({}));
    return json({
      approved: true,
      estimate_id: approved.data,
      invoice_id: created.invoice_id || null,
      public_url: created.public_url || null,
      invoice_error: created.error || null,
    });
  } catch (e) {
    console.error("estimate-approve", e);
    return json({ error: "The estimate did not approve" }, 500);
  }
});
