// Reconciles Square invoices that are still open. Team can run it, and a nightly caller can pass the service key.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { SQUARE_VERSION, squareHost } from "../_shared/square.ts";
import { paidAmountMatches } from "../_shared/invoice-fields.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const auth = req.headers.get("Authorization") || "";
    const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    const body = await req.json().catch(() => ({}));
    if (body.pay && body.invoice_id) {
      if (!user) return json({ error: "Sign in required" }, 401);
      const { data: inv } = await sb.from("rz_invoices").select("id,public_url,release_id").eq("id", body.invoice_id).maybeSingle();
      const { data: rel } = inv ? await sb.from("releases").select("user_id").eq("id", inv.release_id).maybeSingle() : { data: null };
      const { data: team } = await sb.rpc("is_team_member", { _user_id: user.id });
      if (!inv || (rel?.user_id !== user.id && !team)) return json({ error: "Not your invoice" }, 403);
      return json({ public_url: inv.public_url });
    }
    if (user) {
      const { data: team } = await sb.rpc("is_team_member", { _user_id: user.id });
      if (!team) return json({ error: "Team only" }, 403);
    } else if (auth !== `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`) {
      return json({ error: "Not allowed" }, 401);
    }
    const token = Deno.env.get("SQUARE_ACCESS_TOKEN") || "";
    // An empty token would call Square with no auth on every open invoice.
    if (!token) return json({ error: "Square is not connected." }, 503);
    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    let query = sb.from("rz_invoices").select("id,square_invoice_id,release_id,kind,amount_cents").in("status", ["draft", "unpaid", "scheduled", "partially_paid"]);
    if (body.invoice_id) query = query.eq("id", body.invoice_id);
    else query = query.lt("created_at", since);
    const { data: rows } = await query.limit(50);
    let updated = 0;
    for (const row of rows || []) {
      if (!row.square_invoice_id) continue;
      const res = await fetch(`${squareHost(Deno.env.get("SQUARE_ENVIRONMENT"))}/v2/invoices/${row.square_invoice_id}`, { headers: { Authorization: `Bearer ${token}`, "Square-Version": SQUARE_VERSION } });
      const data = await res.json();
      const status = String(data.invoice?.status || "");
      const paidCents = Number(data.invoice?.payment_requests?.[0]?.total_completed_amount_money?.amount || 0);
      if (status === "PAID" && paidAmountMatches(Number(row.amount_cents), paidCents)) {
        await sb.from("rz_invoices").update({ status: "paid", paid_at: new Date().toISOString(), public_url: data.invoice.public_url || null }).eq("id", row.id);
        if (row.kind === "deposit" || row.kind === "full_upfront" || row.kind === "balance") {
          await sb.rpc("rz_on_deposit_paid", { p_release: row.release_id });
        }
        updated += 1;
      }
    }
    return json({ updated });
  } catch (e) {
    console.error("square-sync", e);
    return json({ error: "Sync failed" }, 500);
  }
});
