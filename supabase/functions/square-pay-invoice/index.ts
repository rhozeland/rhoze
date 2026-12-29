// Pays the Square order created at approval. The hosted invoice is not canceled.
// A decline leaves the order unpaid. A second tab is blocked by pay_lock_at.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { squareLocationId } from "../_shared/square.ts";
import { squareFetch, squareReady } from "../_shared/square-client.ts";
import { paidAmountMatches } from "../_shared/invoice-fields.ts";
import { paymentAmountCents } from "../_shared/estimate-flow.ts";
import { canStartInPagePay, paymentIdempotencyKey } from "../_shared/payment-guard.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function square(path: string, body: unknown) {
  const res = await squareFetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.errors?.[0]?.detail || "Square request failed");
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = Deno.env.get("SUPABASE_URL")!;
  const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let invoiceId = "";
  try {
    const auth = req.headers.get("Authorization") || "";
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Sign in required" }, 401);

    const body = await req.json().catch(() => ({}));
    invoiceId = String(body.invoice_id || "");
    const sourceId = String(body.source_id || "");
    if (!invoiceId || !sourceId) return json({ error: "Payment details are missing" }, 400);

    const { data: inv } = await sb.from("rz_invoices").select("id,release_id,amount_cents,status,kind,square_invoice_id,square_order_id,pay_lock_at").eq("id", invoiceId).maybeSingle();
    if (!inv) return json({ error: "Invoice not found" }, 404);
    const { data: release } = await sb.from("releases").select("id,user_id,title,square_customer_id").eq("id", inv.release_id).maybeSingle();
    const { data: team } = await sb.rpc("is_team_member", { _user_id: user.id });
    if (release?.user_id !== user.id && !team) return json({ error: "Not your invoice" }, 403);
    if (inv.status === "paid") return json({ status: "paid", reused: true });

    const gate = canStartInPagePay(inv);
    if (!gate.ok && gate.reason === "hosted") return json({ error: "Use the Square invoice to pay this bill.", public_url: null }, 409);
    if (!gate.ok && gate.reason === "locked") return json({ error: "A payment is already in progress." }, 409);

    const amount = paymentAmountCents(Number(inv.amount_cents), body.amount_cents);
    if (!amount) return json({ error: "The invoice amount is not ready" }, 400);
    if (!squareReady()) return json({ error: "Payment is not ready yet." }, 503);

    const stale = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const locked = await sb.from("rz_invoices").update({ pay_lock_at: new Date().toISOString() }).eq("id", inv.id).neq("status", "paid").is("square_invoice_id", null).or(`pay_lock_at.is.null,pay_lock_at.lt.${stale}`).select("id").maybeSingle();
    if (!locked.data) return json({ error: "A payment is already in progress." }, 409);

    let orderId = inv.square_order_id as string | null;
    const location = squareLocationId(Deno.env.get("SQUARE_LOCATION_ID"));
    if (!orderId) {
      const order = await square("/v2/orders", {
        idempotency_key: `${String(inv.id).replace(/-/g, "").slice(0, 36)}o`,
        order: {
          location_id: location,
          reference_id: inv.id,
          customer_id: release?.square_customer_id || undefined,
          line_items: [{ name: release?.title || "Project payment", quantity: "1", base_price_money: { amount, currency: "CAD" } }],
        },
      });
      orderId = order.order?.id;
      await sb.from("rz_invoices").update({ square_order_id: orderId }).eq("id", inv.id);
    }

    let paid;
    try {
      paid = await square("/v2/payments", {
        idempotency_key: paymentIdempotencyKey(inv.id),
        source_id: sourceId,
        amount_money: { amount, currency: "CAD" },
        order_id: orderId,
        location_id: location,
        autocomplete: true,
      });
    } catch (e) {
      // Decline: unlock and leave the order unpaid so the client can try again.
      await sb.from("rz_invoices").update({ pay_lock_at: null }).eq("id", inv.id).neq("status", "paid");
      return json({ error: e instanceof Error ? e.message : "The card was declined. You can try again." }, 402);
    }

    const payment = paid.payment || {};
    const paidCents = Number(payment.amount_money?.amount || 0);
    if (payment.status !== "COMPLETED" || !paidAmountMatches(amount, paidCents)) {
      await sb.from("rz_invoices").update({ pay_lock_at: null }).eq("id", inv.id).neq("status", "paid");
      return json({ error: "The payment did not complete. You can try again." }, 402);
    }

    await sb.from("rz_invoices").update({
      status: "paid",
      paid_at: new Date().toISOString(),
      pay_lock_at: null,
      square_order_id: orderId,
      square_payment_id: payment.id || null,
      receipt_url: payment.receipt_url || null,
    }).eq("id", inv.id);
    await sb.from("rz_payments").upsert({
      invoice_id: inv.id,
      square_payment_id: String(payment.id),
      amount_cents: paidCents,
      status: "paid",
      receipt_url: payment.receipt_url || null,
    }, { onConflict: "square_payment_id" });
    if (inv.kind === "deposit" || inv.kind === "full_upfront" || inv.kind === "balance") {
      await sb.rpc("rz_on_deposit_paid", { p_release: inv.release_id });
    }
    return json({ status: "paid", receipt_url: payment.receipt_url || null });
  } catch (e) {
    if (invoiceId) await sb.from("rz_invoices").update({ pay_lock_at: null }).eq("id", invoiceId).neq("status", "paid");
    console.error("square-pay-invoice", e);
    return json({ error: "The payment did not go through. You can try again." }, 500);
  }
});
