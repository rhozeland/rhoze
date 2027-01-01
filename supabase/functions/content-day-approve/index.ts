// Team approves or declines a content day. Approval creates the deposit invoice from the stored amount.
// Tests must not call live Square.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { squareLocationId } from "../_shared/square.ts";
import { squareFetch, squareReady } from "../_shared/square-client.ts";
import { sendCollabEmail } from "../_shared/collab-email.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const auth = req.headers.get("Authorization") || "";
    const url = Deno.env.get("SUPABASE_URL")!;
    const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: "Sign in required" }, 401);
    const body = await req.json().catch(() => ({}));
    const bookingId = String(body.booking_id || "");
    const approve = body.approve === true;
    const decided = await userClient.rpc("content_day_decide", { p_booking: bookingId, p_approve: approve, p_note: String(body.note || "") });
    if (decided.error) return json({ error: decided.error.message }, 400);

    const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: booking } = await sb.from("content_day_bookings").select("id,release_id,client_email,deposit_cents,status").eq("id", bookingId).maybeSingle();
    if (!booking) return json({ error: "Booking not found" }, 404);

    if (booking.client_email) {
      await sendCollabEmail({
        to: booking.client_email,
        subject: approve ? "Your content session is approved" : "Your content session request",
        text: approve
          ? "Rhozeland approved your content session. Open your workspace to pay the deposit and confirm the time."
          : "Rhozeland could not take this content session. Open your workspace for the note.",
        idempotencyKey: `content-day-${booking.id}-${approve ? "approved" : "declined"}`,
      }).catch(() => null);
    }

    if (!approve) return json({ ok: true, status: "declined" });

    let invoiceId: string | null = null;
    if (squareReady() && booking.release_id) {
      const { data: existing } = await sb.from("rz_invoices").select("id").eq("release_id", booking.release_id).eq("kind", "deposit").neq("status", "canceled").maybeSingle();
      if (existing?.id) invoiceId = existing.id;
      else {
        const { data: row } = await sb.from("rz_invoices").insert({
          release_id: booking.release_id,
          kind: "deposit",
          amount_cents: booking.deposit_cents,
          currency: "CAD",
          status: "unpaid",
        }).select("id").single();
        invoiceId = row?.id || null;
        if (invoiceId && booking.client_email) {
          try {
            const location = squareLocationId(Deno.env.get("SQUARE_LOCATION_ID"));
            const order = await squareFetch("/v2/orders", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                idempotency_key: invoiceId.replace(/-/g, "").slice(0, 40),
                order: {
                  location_id: location,
                  reference_id: invoiceId,
                  line_items: [{ name: "Content session deposit", quantity: "1", base_price_money: { amount: booking.deposit_cents, currency: "CAD" } }],
                },
              }),
            });
            const made = await order.json().catch(() => ({}));
            if (made.order?.id) await sb.from("rz_invoices").update({ square_order_id: made.order.id, status: "unpaid" }).eq("id", invoiceId);
          } catch {
            // The deposit row still exists. The client can pay once Square is ready.
          }
        }
      }
      if (invoiceId) await sb.from("content_day_bookings").update({ invoice_id: invoiceId }).eq("id", booking.id);
    } else if (booking.release_id) {
      const { data: row } = await sb.from("rz_invoices").insert({
        release_id: booking.release_id,
        kind: "deposit",
        amount_cents: booking.deposit_cents,
        currency: "CAD",
        status: "unpaid",
      }).select("id").single();
      invoiceId = row?.id || null;
    }

    return json({ ok: true, status: "deposit_due", invoice_id: invoiceId, deposit_cents: booking.deposit_cents });
  } catch (e) {
    console.error("content-day-approve", e);
    return json({ error: "The content session decision did not save" }, 500);
  }
});
