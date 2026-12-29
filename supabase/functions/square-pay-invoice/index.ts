// Pays an approved invoice inside the workspace.
// Square cannot CreatePayment an order that already belongs to an invoice,
// so this cancels the unpaid invoice, then charges a fresh order for the stored amount.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { squareLocationId } from "../_shared/square.ts";
import { squareFetch, squareReady } from "../_shared/square-client.ts";
import { paidAmountMatches } from "../_shared/invoice-fields.ts";
import { paymentAmountCents } from "../_shared/estimate-flow.ts";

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
  try {
    const auth = req.headers.get("Authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Sign in required" }, 401);

    const body = await req.json().catch(() => ({}));
    const invoiceId = String(body.invoice_id || "");
    const sourceId = String(body.source_id || "");
    if (!invoiceId || !sourceId) return json({ error: "Payment details are missing" }, 400);

    const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: inv } = await sb.from("rz_invoices").select("id,release_id,amount_cents,status,kind,square_invoice_id,square_invoice_version,square_order_id").eq("id", invoiceId).maybeSingle();
    if (!inv) return json({ error: "Invoice not found" }, 404);
    const { data: release } = await sb.from("releases").select("id,user_id,title,square_customer_id").eq("id", inv.release_id).maybeSingle();
    const { data: team } = await sb.rpc("is_team_member", { _user_id: user.id });
    if (release?.user_id !== user.id && !team) return json({ error: "Not your invoice" }, 403);
    if (inv.status === "paid") return json({ status: "paid", reused: true });

    // Ignore any amount the browser sent. Charge the stored invoice only.
    const amount = paymentAmountCents(Number(inv.amount_cents), body.amount_cents);
    if (!amount) return json({ error: "The invoice amount is not ready" }, 400);
    if (!squareReady()) return json({ error: "Payment is not ready yet." }, 503);

    if (inv.square_invoice_id) {
      const current = await squareFetch(`/v2/invoices/${inv.square_invoice_id}`, { method: "GET" });
      const live = await current.json().catch(() => ({}));
      const status = String(live.invoice?.status || "").toUpperCase();
      if (status === "PAID") {
        await sb.from("rz_invoices").update({ status: "paid", paid_at: new Date().toISOString() }).eq("id", inv.id);
        return json({ status: "paid", reused: true });
      }
      if (status && status !== "CANCELED" && status !== "DRAFT") {
        await square(`/v2/invoices/${inv.square_invoice_id}/cancel`, { version: live.invoice?.version ?? inv.square_invoice_version ?? 0 });
      }
    }

    const location = squareLocationId(Deno.env.get("SQUARE_LOCATION_ID"));
    const idem = String(inv.id).replace(/-/g, "");
    const order = await square("/v2/orders", {
      idempotency_key: `${idem.slice(0, 36)}p`,
      order: {
        location_id: location,
        reference_id: inv.id,
        customer_id: release?.square_customer_id || undefined,
        line_items: [{ name: release?.title || "Project payment", quantity: "1", base_price_money: { amount, currency: "CAD" } }],
      },
    });
    const paid = await square("/v2/payments", {
      idempotency_key: `${idem.slice(0, 36)}c`,
      source_id: sourceId,
      amount_money: { amount, currency: "CAD" },
      order_id: order.order?.id,
      location_id: location,
      autocomplete: true,
    });
    const payment = paid.payment || {};
    const paidCents = Number(payment.amount_money?.amount || 0);
    if (payment.status !== "COMPLETED" || !paidAmountMatches(amount, paidCents)) {
      return json({ error: "The payment did not complete" }, 402);
    }

    await sb.from("rz_invoices").update({
      status: "paid",
      paid_at: new Date().toISOString(),
      square_order_id: order.order?.id || inv.square_order_id,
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
    console.error("square-pay-invoice", e);
    return json({ error: "The payment did not go through" }, 500);
  }
});
