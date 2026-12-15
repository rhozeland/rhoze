// RhozeOS asks for one email's points. The call is signed with RHOZEOS_HANDOFF_SECRET.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { serviceMessage, serviceSignatureOk } from "../_shared/points-contract.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "GET") return json({ error: "method" }, 405);
  const url = new URL(req.url);
  const email = (url.searchParams.get("email") || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: "bad_email" }, 400);
  const secret = Deno.env.get("RHOZEOS_HANDOFF_SECRET") || "";
  const timestamp = req.headers.get("x-rhoze-timestamp") || "";
  const signature = req.headers.get("x-rhoze-signature") || "";
  const message = serviceMessage(timestamp, "GET", "points-balance", email);
  if (!await serviceSignatureOk(secret, timestamp, signature, message)) return json({ error: "bad_signature" }, 401);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: userId } = await sb.rpc("rz_auth_user_by_email", { p_email: email });
  if (!userId) return json({ error: "user_not_found" }, 404);
  const { data: bal, error } = await sb.rpc("rz_points_balance", { p_user_id: userId });
  if (error) return json({ error: "unavailable" }, 500);
  return json({ email, user_id: userId, points_balance: Number(bal ?? 0) });
});
