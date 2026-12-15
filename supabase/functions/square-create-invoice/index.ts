// Team-only. Creates a Square order and a BALANCE invoice, then publishes it.
// Deposit is the full amount due up front. Milestone invoices are for later changes.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { SQUARE_VERSION, squareHost } from "../_shared/square.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function square(path: string, body: unknown, key: string) {
  const res = await fetch(`${squareHost(Deno.env.get("SQUARE_ENVIRONMENT"))}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${Deno.env.get("SQUARE_ACCESS_TOKEN")}`, "Square-Version": SQUARE_VERSION, "Content-Type": "application/json" },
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
    const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: team } = await sb.rpc("is_team_member", { _user_id: user.id });
    if (!team) return json({ error: "Team only" }, 403);

    const body = await req.json();
    const releaseId = String(body.release_id || "");
    const kind = body.kind === "milestone" || body.kind === "change_order" ? body.kind : "deposit";
    const amount = Math.round(Number(body.amount_cents));
    const title = String(body.title || "Project invoice").slice(0, 200);
    if (!/^[0-9a-f-]{36}$/i.test(releaseId) || !Number.isFinite(amount) || amount < 100) return json({ error: "Check the project and the amount" }, 400);

    const { data: release } = await sb.from("releases").select("id,title,creator_email,square_customer_id").eq("id", releaseId).maybeSingle();
    if (!release) return json({ error: "Project not found" }, 404);
    const email = String(body.email || release.creator_email || "");
    if (!email.includes("@")) return json({ error: "The project needs an email before Square can send an invoice" }, 400);

    const { data: row } = await sb.from("rz_invoices").insert({
      release_id: releaseId, kind, milestone_id: body.milestone_id || null, amount_cents: amount,
      currency: "CAD", status: "draft", due_on: body.due_on || null,
    }).select("id").single();
    const idem = String(row.id).replace(/-/g, "");

    let customerId = release.square_customer_id as string | null;
    if (!customerId) {
      const found = await square("/v2/customers/search", { query: { filter: { email_address: { exact: email } } } }, idem);
      customerId = found.customers?.[0]?.id || null;
      if (!customerId) {
        const made = await square("/v2/customers", { idempotency_key: idem.slice(0, 40), email_address: email, given_name: title.slice(0, 40) }, idem);
        customerId = made.customer?.id;
      }
      if (customerId) await sb.from("releases").update({ square_customer_id: customerId }).eq("id", releaseId);
    }

    // Toronto Square location. An env value still wins when one is set.
    const location = Deno.env.get("SQUARE_LOCATION_ID") || "DDWDTXBFW3T4R";
    if (!location || !customerId) return json({ error: "Square location or customer is missing" }, 500);
    const order = await square("/v2/orders", {
      idempotency_key: `${idem.slice(0, 40)}o`,
      order: {
        location_id: location,
        reference_id: row.id,
        customer_id: customerId,
        line_items: [{ name: title, quantity: "1", base_price_money: { amount, currency: "CAD" } }],
      },
    }, idem);
    const invoice = await square("/v2/invoices", {
      idempotency_key: `${idem.slice(0, 40)}i`,
      invoice: {
        location_id: location,
        order_id: order.order?.id,
        primary_recipient: { customer_id: customerId },
        payment_requests: [{ request_type: "BALANCE", due_date: body.due_on || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) }],
        delivery_method: "EMAIL",
        accepted_payment_methods: { card: true },
        title,
        description: String(body.description || "").slice(0, 500),
      },
    }, idem);
    const published = await square(`/v2/invoices/${invoice.invoice.id}/publish`, { version: invoice.invoice.version, idempotency_key: `${idem.slice(0, 40)}p` }, idem);
    const inv = published.invoice || invoice.invoice;
    await sb.from("rz_invoices").update({
      square_order_id: order.order?.id, square_invoice_id: inv.id, square_invoice_version: inv.version,
      public_url: inv.public_url || null, status: "unpaid",
    }).eq("id", row.id);
    if (kind === "deposit") await sb.from("releases").update({ client_status: "deposit_pending" }).eq("id", releaseId);
    return json({ invoice_id: row.id, public_url: inv.public_url || null, status: "unpaid" });
  } catch (e) {
    console.error("square-create-invoice", e);
    return json({ error: "Couldn't create the Square invoice" }, 500);
  }
});
