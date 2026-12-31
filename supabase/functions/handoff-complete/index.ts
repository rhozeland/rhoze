// Rhoze calls this after publish. HMAC of the raw body is the only auth.
// Marks the handoff imported and stores the pitch URL so the workspace can show On Rhoze.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { verifyHandoff } from "../_shared/handoff-contract.ts";
import { allowedPitchUrl, verifyBodyHmac } from "../_shared/handoff-hmac.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function text(value: unknown) {
  return String(value || "").trim();
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "validation" }, 405);

  const secret = Deno.env.get("RHOZEOS_HANDOFF_SECRET") || "";
  if (!secret) return json({ error: "not_setup" }, 503);
  const raw = await req.text();
  const header = req.headers.get("X-Rhozeos-Signature");
  if (!(await verifyBodyHmac(secret, raw, header))) return json({ error: "invalid_signature" }, 401);

  let body: Record<string, unknown> = {};
  try { body = JSON.parse(raw || "{}"); } catch { return json({ error: "validation" }, 400); }

  const pitchId = text(body.pitch_id);
  const appBase = Deno.env.get("RHOZEOS_APP_BASE") || "https://rhozeland.app";
  const pitchUrl = allowedPitchUrl(text(body.pitch_url) || (pitchId ? `${appBase.replace(/\/+$/, "")}/pitch/${pitchId}` : ""), appBase);
  if (!pitchId || !pitchUrl) return json({ error: "validation" }, 400);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // Replay: this pitch was already written back.
  const { data: byPitch } = await sb.from("rz_handoffs").select("id,user_id,status,rhozeos_url,release_id").eq("pitch_id", pitchId).maybeSingle();
  if (byPitch?.status === "imported" && byPitch.rhozeos_url) {
    return json({ ok: true, handoff_id: byPitch.id, rhozeos_url: byPitch.rhozeos_url, reused: true });
  }

  let handoffId = text(body.handoff_id);
  const token = text(body.token);
  if (!handoffId && token) {
    const claims = await verifyHandoff(secret, token);
    if (claims) handoffId = claims.handoff_id;
  }

  let row: { id: string; user_id: string; release_id: string; status: string; snapshot: { source_ref?: string; account?: { email?: string; user_id?: string } } } | null = null;
  if (handoffId) {
    const found = await sb.from("rz_handoffs").select("id,user_id,release_id,status,snapshot").eq("id", handoffId).maybeSingle();
    row = found.data;
  }
  const sourceRef = text(body.source_ref) || text(body.release_id) || text(body.rhozeland_handoff_id);
  if (!row && sourceRef) {
    const found = await sb.from("rz_handoffs").select("id,user_id,release_id,status,snapshot").eq("release_id", sourceRef).in("status", ["issued", "used", "imported"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
    row = found.data;
  }
  const email = text(body.email).toLowerCase();
  if (!row && email) {
    const { data: profiles } = await sb.from("profiles").select("id,email").ilike("email", email);
    const match = (profiles || []).filter((profile) => text(profile.email).toLowerCase() === email);
    if (match.length === 1) {
      const found = await sb.from("rz_handoffs").select("id,user_id,release_id,status,snapshot").eq("user_id", match[0].id).in("status", ["used", "issued"]).order("created_at", { ascending: false }).limit(1).maybeSingle();
      row = found.data;
    }
  }
  // The live Rhoze publish call currently sends pitch_id and pitch_url only.
  // If exactly one used handoff is still waiting, that is the row to close.
  if (!row) {
    const { data: waiting } = await sb.from("rz_handoffs").select("id,user_id,release_id,status,snapshot").eq("status", "used").is("rhozeos_url", null).order("used_at", { ascending: false }).limit(2);
    if ((waiting || []).length === 1) row = waiting![0];
  }
  if (!row) return json({ error: "validation" }, 400);

  const rhozeUser = text(body.rhozeos_user_id);
  const { error } = await sb.from("rz_handoffs").update({
    status: "imported",
    rhozeos_url: pitchUrl,
    rhozeos_project_id: pitchId,
    pitch_id: pitchId,
  }).eq("id", row.id);
  if (error) return json({ error: "complete_failed" }, 500);

  const linkPatch: Record<string, unknown> = { status: "linked", linked_at: new Date().toISOString() };
  if (rhozeUser) linkPatch.rhozeos_user_id = rhozeUser;
  const { data: link } = await sb.from("rhozeos_links").select("rhozeland_user_id").eq("rhozeland_user_id", row.user_id).maybeSingle();
  if (link) await sb.from("rhozeos_links").update(linkPatch).eq("rhozeland_user_id", row.user_id);
  else await sb.from("rhozeos_links").insert({ rhozeland_user_id: row.user_id, ...linkPatch });

  return json({ ok: true, handoff_id: row.id, rhozeos_url: pitchUrl });
});
