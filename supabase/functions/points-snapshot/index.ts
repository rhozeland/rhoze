// Rhoze asks for the current Rhoze points of one linked email.
// HMAC of the raw body is the auth. Points have no cash value.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { mapRewardsLedger, verifyBodyHmac } from "../_shared/handoff-hmac.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "validation" }, 405);

  const secret = Deno.env.get("RHOZEOS_HANDOFF_SECRET") || "";
  if (!secret) return json({ error: "not_setup" }, 503);
  const raw = await req.text();
  if (!(await verifyBodyHmac(secret, raw, req.headers.get("X-Rhozeos-Signature")))) {
    return json({ error: "invalid_signature" }, 401);
  }

  let body: { email?: string } = {};
  try { body = JSON.parse(raw || "{}"); } catch { return json({ error: "validation" }, 400); }
  const email = String(body.email || "").trim().toLowerCase();
  if (!email || !email.includes("@")) return json({ error: "validation" }, 400);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // Empty answer for an unknown email, so this call cannot list accounts.
  const empty = { ok: true, balance: 0, recent: [], unit: "Rhoze points", cash_value: false };
  const { data: profiles } = await sb.from("profiles").select("id,email").ilike("email", email);
  const matches = (profiles || []).filter((profile) => String(profile.email || "").trim().toLowerCase() === email);
  if (matches.length !== 1) return json(empty);

  const { data: authUser } = await sb.auth.admin.getUserById(matches[0].id);
  const confirmed = authUser.user?.email_confirmed_at && String(authUser.user.email || "").trim().toLowerCase() === email;
  if (!confirmed) return json(empty);

  const { data: ledger } = await sb.from("user_rewards_ledger").select("kind,amount,ref_id,created_at").eq("user_id", matches[0].id).order("created_at", { ascending: false });
  const rewards = mapRewardsLedger(ledger || []);
  return json({
    ok: true,
    balance: rewards.balance,
    recent: rewards.recent,
    unit: "Rhoze points",
    cash_value: false,
  });
});
