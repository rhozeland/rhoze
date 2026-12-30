// Returns the Square hosted invoice URL for an invoice the caller owns. Money stays on Square.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const auth = req.headers.get("Authorization") || "";
  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return json({ error: "Sign in required" }, 401);
  const body = await req.json().catch(() => ({}));
  const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: inv } = await sb.from("rz_invoices").select("public_url,release_id,status").eq("id", body.invoice_id).maybeSingle();
  if (!inv) return json({ error: "Invoice not found" }, 404);
  const { data: rel } = await sb.from("releases").select("user_id").eq("id", inv.release_id).maybeSingle();
  const { data: team } = await sb.rpc("is_team_member", { _user_id: user.id });
  if (rel?.user_id !== user.id && !team) return json({ error: "Not your invoice" }, 403);
  if (inv.public_url) return json({ public_url: inv.public_url, status: inv.status });
  // Hosted invoice is created only when the client asks for it.
  const created = await fetch(`${url}/functions/v1/square-create-invoice`, {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify({ release_id: inv.release_id, hosted: true }),
  });
  const data = await created.json().catch(() => ({}));
  if (!data.public_url) return json({ error: data.error || "The invoice is not ready to pay yet" }, 409);
  return json({ public_url: data.public_url, status: data.status || inv.status });
});
