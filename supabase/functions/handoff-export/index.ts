// RhozeOS calls this once with the signed token and receives the snapshot. A second call is refused.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { verifyHandoff } from "../../../src/create/handoff-contract.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = new URL(req.url);
  const token = url.searchParams.get("token") || (await req.json().catch(() => ({}))).token || "";
  const secret = Deno.env.get("RHOZEOS_HANDOFF_SECRET") || "";
  const claims = secret ? await verifyHandoff(secret, token) : null;
  if (!claims) return json({ error: "token_expired" }, 401);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: row } = await sb.from("rz_handoffs").select("id,snapshot,snapshot_hash,status,expires_at").eq("id", claims.handoff_id).maybeSingle();
  if (!row || row.snapshot_hash !== claims.snapshot_hash) return json({ error: "validation" }, 400);
  if (row.status !== "issued" || new Date(row.expires_at).getTime() < Date.now()) return json({ error: "token_reused" }, 409);
  const { data: used } = await sb.from("rz_handoffs").update({ status: "used", used_at: new Date().toISOString() }).eq("id", row.id).eq("status", "issued").select("id").maybeSingle();
  if (!used) return json({ error: "token_reused" }, 409);
  return json({ snapshot: row.snapshot, handoff_id: row.id });
});
