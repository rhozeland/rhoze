// RhozeOS spends points on a pledge. The same idempotency key never spends twice.
// 1 point is 1 cent. Points cannot cover more than half the pledge.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { redeemBlock, serviceMessage, serviceSignatureOk } from "../_shared/points-contract.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const STATUS: Record<string, number> = { bad_points: 400, bad_key: 400, bad_pledge: 400, pledge_cents_required: 400, over_half: 422, insufficient_points: 409, already_redeemed: 409 };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const raw = await req.text();
  const secret = Deno.env.get("RHOZEOS_HANDOFF_SECRET") || "";
  const timestamp = req.headers.get("x-rhoze-timestamp") || "";
  const signature = req.headers.get("x-rhoze-signature") || "";
  const message = serviceMessage(timestamp, "POST", "points-redeem", raw);
  if (!await serviceSignatureOk(secret, timestamp, signature, message)) return json({ error: "bad_signature" }, 401);

  let body: { email?: string; points?: number; pledge_id?: string; idempotency_key?: string; pledge_cents?: number };
  try { body = JSON.parse(raw); } catch { return json({ error: "bad_json" }, 400); }
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return json({ error: "bad_email" }, 400);
  const points = Number(body.points);
  const pledgeCents = Number(body.pledge_cents);
  const blocked = redeemBlock(points, pledgeCents);
  if (blocked) return json({ error: blocked, max_points: Number.isInteger(pledgeCents) ? Math.floor(pledgeCents / 2) : 0 }, STATUS[blocked] || 400);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: userId } = await sb.rpc("rz_auth_user_by_email", { p_email: email });
  if (!userId) return json({ error: "user_not_found" }, 404);
  const { data, error } = await sb.rpc("rz_redeem_points", {
    p_user_id: userId,
    p_email: email,
    p_points: points,
    p_pledge_id: String(body.pledge_id || ""),
    p_key: String(body.idempotency_key || ""),
    p_pledge_cents: pledgeCents,
  });
  if (error || !data) return json({ error: "unavailable" }, 500);
  const row = data as { ok?: boolean; error?: string };
  if (!row.ok) return json(row, STATUS[row.error || ""] || 400);
  return json(row);
});
