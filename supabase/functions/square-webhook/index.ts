// Public Square webhook. Signature is checked before any write. Repeated event ids are ignored.
import { createClient } from "npm:@supabase/supabase-js@2";
import { squareSignature, squareWebhookUrl, timingSafeEqual } from "../_shared/square.ts";
import { paidAmountMatches, paidCentsFromEvent } from "../_shared/invoice-fields.ts";
import { webhookMayWriteStatus } from "../_shared/payment-guard.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok", { status: 200 });
  const raw = await req.text();
  const key = Deno.env.get("SQUARE_WEBHOOK_SIGNATURE_KEY") || "";
  const notify = squareWebhookUrl(Deno.env.get("SQUARE_WEBHOOK_URL"), Deno.env.get("SUPABASE_URL"));
  const header = req.headers.get("x-square-hmacsha256-signature") || "";
  if (!key || !notify) return new Response("missing signature config", { status: 500 });
  const expect = await squareSignature(key, notify, raw);
  if (!timingSafeEqual(expect, header)) return new Response("invalid signature", { status: 403 });

  const event = JSON.parse(raw);
  const eventId = String(event.event_id || "");
  if (!eventId) return new Response("no event", { status: 400 });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error: dup } = await sb.from("rz_square_events").insert({ event_id: eventId, type: event.type, payload: event });
  // Only a unique clash is a repeat. Any other write error must be retried.
  if (dup?.code === "23505") return new Response("ok", { status: 200 });
  if (dup) return new Response("event store failed", { status: 500 });

  const invoice = event.data?.object?.invoice;
  const payment = event.data?.object?.payment;
  const squareId = invoice?.id || event.data?.id;
  const orderId = payment?.order_id || invoice?.order_id;
  if ((squareId || orderId) && ["invoice.payment_made", "invoice.updated", "invoice.canceled", "invoice.refunded", "payment.updated"].includes(event.type)) {
    const status = String(invoice?.status || payment?.status || "").toUpperCase();
    const mapped = status === "PAID" || status === "COMPLETED" ? "paid" : status === "CANCELED" ? "canceled" : status === "REFUNDED" ? "refunded" : status === "PARTIALLY_PAID" ? "partially_paid" : status === "UNPAID" ? "unpaid" : null;
    if (mapped || event.type === "invoice.payment_made") {
      const next = event.type === "invoice.payment_made" || mapped === "paid" ? "paid" : mapped;
      if (next) {
        const cols = "id,kind,release_id,milestone_id,amount_cents,status,square_invoice_id,square_order_id";
        let row = squareId ? (await sb.from("rz_invoices").select(cols).eq("square_invoice_id", squareId).maybeSingle()).data : null;
        if (!row && orderId) row = (await sb.from("rz_invoices").select(cols).eq("square_order_id", orderId).maybeSingle()).data;
        if (row && !webhookMayWriteStatus(row.status, next)) return new Response("ok", { status: 200 });
        const paymentId = payment?.id || invoice?.payment_requests?.[0]?.uid;
        const paidCents = paidCentsFromEvent(invoice, payment);
        const amountOk = row ? paidAmountMatches(Number(row.amount_cents), paidCents) : false;
        // A short payment must not mark the invoice paid or start the project.
        if (!(next === "paid" && !amountOk)) {
          const patch: Record<string, unknown> = { status: next, square_invoice_version: invoice?.version ?? null };
          if (next === "paid") patch.paid_at = new Date().toISOString();
          if (invoice?.public_url) patch.public_url = invoice.public_url;
          if (row?.id) await sb.from("rz_invoices").update(patch).eq("id", row.id);
          else if (squareId) await sb.from("rz_invoices").update(patch).eq("square_invoice_id", squareId);
          if (row && paymentId && next === "paid" && amountOk) {
            await sb.from("rz_payments").upsert({
              invoice_id: row.id,
              square_payment_id: String(paymentId),
              amount_cents: paidCents,
              status: "paid",
              receipt_url: payment?.receipt_url || null,
            }, { onConflict: "square_payment_id" });
          }
          if (row && next === "paid" && amountOk && (row.kind === "deposit" || row.kind === "full_upfront" || row.kind === "balance")) {
            const advanced = await sb.rpc("rz_on_deposit_paid", { p_release: row.release_id });
            if (advanced.error) await sb.from("releases").update({ client_status: "in_production" }).eq("id", row.release_id);
            const { data: rel } = await sb.from("releases").select("creator_email,title,email_notifications_enabled").eq("id", row.release_id).maybeSingle();
            // Email is best-effort. A failed send must not undo a confirmed payment.
            if (rel?.creator_email && rel.email_notifications_enabled) {
              const { sendCollabEmail } = await import("../_shared/collab-email.ts");
              await sendCollabEmail({
                to: rel.creator_email,
                subject: rel.title || "Your project",
                text: "Your payment is in. The project is in production.",
                idempotencyKey: `paid-${row.id}`,
              }).catch(() => null);
            }
          }
          if (row?.milestone_id && next === "paid" && amountOk) {
            await sb.from("rz_milestones").update({ status: "approved" }).eq("id", row.milestone_id).eq("status", "submitted");
          }
        }
      }
    }
  }
  return new Response("ok", { status: 200 });
});
