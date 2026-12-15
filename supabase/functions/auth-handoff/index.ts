// RhozeOS sends a person here with a signed token. We open the same email on rhozeland.com.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { verifyRhozeosSignIn } from "../_shared/handoff-contract.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  const body = await req.json().catch(() => ({}));
  const secret = Deno.env.get("RHOZEOS_HANDOFF_SECRET") || "";
  const claims = await verifyRhozeosSignIn(secret, String(body.token || ""));
  if (!claims) return json({ error: "token_expired" }, 401);
  const email = claims.email.trim().toLowerCase();
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  let userId = (await sb.rpc("rz_auth_user_by_email", { p_email: email })).data as string | null;
  let created = false;
  if (!userId) {
    // First visit from RhozeOS. The email is already verified on that side.
    const { data, error } = await sb.auth.admin.createUser({ email, email_confirm: true });
    if (data?.user?.id) { userId = data.user.id; created = true; }
    else if (error) userId = (await sb.rpc("rz_auth_user_by_email", { p_email: email })).data as string | null;
  }
  if (!userId) return json({ error: "provision_failed" }, 500);

  const { data: link, error: linkError } = await sb.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = link?.properties?.hashed_token;
  if (linkError || !tokenHash) return json({ error: "sign_in_failed" }, 500);
  return json({ email, user_id: userId, created, token_hash: tokenHash, type: "magiclink" });
});
