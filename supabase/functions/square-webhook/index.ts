// Public Square webhook. Signature is checked before any write. Repeated event ids are ignored.
import { createClient } from "npm:@supabase/supabase-js@2";
import { squareSignature, timingSafeEqual } from "../_shared/square.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("ok", { status: 200 });
  const raw = await req.text();
  const key = Deno.env.get("SQUARE_WEBHOOK_SIGNATURE_KEY") || "";
  const notify = Deno.env.get("SQUARE_WEBHOOK_URL") || "";
  const header = req.headers.get("x-square-hmacsha256-signature") || "";
  if (!key || !notify) return new Response("missing signature config", { status: 500 });
  const expect = await squareSignature(key, notify, raw);
  if (!timingSafeEqual(expect, header)) return new Response("invalid signature", { status: 403 });

  const event = JSON.parse(raw);
  const eventId = String(event.event_id || "");
  if (!eventId) return new Response("no event", { status: 400 });
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { error: dup } = await sb.from("rz_square_events").insert({ event_id: eventId, type: event.type, payload: event });
  if (dup) return new Response("ok", { status: 200 });

  const invoice = event.data?.object?.invoice;
  const squareId = invoice?.id || event.data?.id;
  if (squareId && ["invoice.payment_made", "invoice.updated", "invoice.canceled", "invoice.refunded", "payment.updated"].includes(event.type)) {
    const status = String(invoice?.status || "").toUpperCase();
    const mapped = status === "PAID" ? "paid" : status === "CANCELED" ? "canceled" : status === "REFUNDED" ? "refunded" : status === "PARTIALLY_PAID" ? "partially_paid" : status === "UNPAID" ? "unpaid" : null;
    if (mapped || event.type === "invoice.payment_made") {
      const next = event.type === "invoice.payment_made" || mapped === "paid" ? "paid" : mapped;
      if (next) {
        const patch: Record<string, unknown> = { status: next, square_invoice_version: invoice?.version ?? null };
        if (next === "paid") patch.paid_at = new Date().toISOString();
        if (invoice?.public_url) patch.public_url = invoice.public_url;
        const { data: row } = await sb.from("rz_invoices").update(patch).eq("square_invoice_id", squareId).select("id,kind,release_id,milestone_id").maybeSingle();
        const payment = event.data?.object?.payment || invoice?.payment_requests?.[0];
        const paymentId = payment?.payment_id || payment?.id;
        if (row && paymentId && next === "paid") {
          await sb.from("rz_payments").upsert({
            invoice_id: row.id,
            square_payment_id: String(paymentId),
            amount_cents: Number(payment?.amount_money?.amount || payment?.total_completed_amount_money?.amount || 0),
            status: "paid",
            receipt_url: payment?.receipt_url || null,
          }, { onConflict: "square_payment_id" });
        }
        if (row && next === "paid" && row.kind === "deposit") {
          const advanced = await sb.rpc("rz_on_deposit_paid", { p_release: row.release_id });
          if (advanced.error) await sb.from("releases").update({ client_status: "in_production" }).eq("id", row.release_id);
          const { data: rel } = await sb.from("releases").select("creator_email,title").eq("id", row.release_id).maybeSingle();
          if (rel?.creator_email) {
            await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/send-transactional-email`, {
              method: "POST",
              headers: { Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`, "Content-Type": "application/json" },
              body: JSON.stringify({ templateName: "portal-update", recipientEmail: rel.creator_email, templateData: { title: rel.title || "Your project", line: "Your deposit is in. The project is in production." } }),
            }).catch(() => {});
          }
        }
        if (row?.milestone_id && next === "paid") {
          await sb.from("rz_milestones").update({ status: "approved" }).eq("id", row.milestone_id).eq("status", "submitted");
        }
      }
    }
  }
  return new Response("ok", { status: 200 });
});
