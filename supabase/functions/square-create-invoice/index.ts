// Creates a Square CAD invoice for the full project price, paid up front.
// Team can send it with a proposal. The client can trigger it only after accepting.
// A second call reuses the existing invoice. Tests must not call this against live Square.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { squareLocationId } from "../_shared/square.ts";
import { squareFetch, squareReady } from "../_shared/square-client.ts";
import { deriveInvoiceFields } from "../_shared/invoice-fields.ts";
import { canCreateUpfrontInvoice } from "../_shared/estimate-flow.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function square(path: string, body: unknown, key: string) {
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
    const sb = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: team } = await sb.rpc("is_team_member", { _user_id: user.id });

    const body = await req.json();
    const releaseId = String(body.release_id || "");
    if (!/^[0-9a-f-]{36}$/i.test(releaseId)) return json({ error: "Check the project and the amount" }, 400);

    const { data: release } = await sb.from("releases").select("id,title,creator_email,square_customer_id,user_id,client_status").eq("id", releaseId).maybeSingle();
    if (!release) return json({ error: "Project not found" }, 404);

    const owner = release.user_id === user.id;
    const { data: proposal } = await sb.from("rz_proposals").select("id,status,price_cents,scope").eq("release_id", releaseId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    const accepted = proposal?.status === "accepted" || release.client_status === "accepted";
    // Full payment waits for approval. Team change orders can still bill later.
    const wantsUpfront = !body.kind || body.kind === "full_upfront" || body.kind === "deposit";
    if (wantsUpfront && !canCreateUpfrontInvoice({ team: Boolean(team), owner, estimateStatus: proposal?.status, releaseStatus: release.client_status })) {
      return json({ error: "The invoice is created only after the client approves the estimate" }, 403);
    }
    if (!team && !(owner && accepted)) return json({ error: "Only the team, or the client after approving the estimate, can create this invoice" }, 403);

    // Clients cannot name the price, the email, or the invoice kind. Those come from the project.
    const fields = deriveInvoiceFields({
      team: Boolean(team),
      body,
      proposalPrice: proposal?.price_cents,
      proposalScope: proposal?.scope,
      releaseTitle: release.title,
      releaseEmail: release.creator_email,
    });
    if (!Number.isFinite(fields.amount) || fields.amount < 100) return json({ error: "Check the project and the amount" }, 400);

    let existingQuery = sb.from("rz_invoices")
      .select("id,square_invoice_id,square_order_id,public_url,status,amount_cents,kind")
      .eq("release_id", releaseId)
      .eq("kind", fields.kind)
      .neq("status", "canceled")
      .order("created_at", { ascending: false })
      .limit(1);
    if (fields.kind === "full_upfront") {
      existingQuery = sb.from("rz_invoices")
        .select("id,square_invoice_id,square_order_id,public_url,status,amount_cents,kind")
        .eq("release_id", releaseId)
        .in("kind", ["deposit", "full_upfront"])
        .neq("status", "canceled")
        .order("created_at", { ascending: false })
        .limit(1);
    } else if (fields.milestoneId) {
      existingQuery = existingQuery.eq("milestone_id", fields.milestoneId);
    }
    const { data: existing } = await existingQuery.maybeSingle();
    if (existing?.status === "paid") return json({ invoice_id: existing.id, public_url: existing.public_url, status: "paid", reused: true });
    const hosted = body.hosted === true;
    // Approval stores a Square order only. The hosted invoice waits until someone asks for it.
    if (!hosted && existing?.square_order_id) {
      return json({ invoice_id: existing.id, public_url: existing.public_url || null, order_id: existing.square_order_id, status: existing.status, reused: true });
    }
    if (hosted && existing?.square_invoice_id && existing.public_url) {
      return json({ invoice_id: existing.id, public_url: existing.public_url, status: existing.status, reused: true });
    }

    if (!squareReady()) {
      return json({ error: "The invoice is not ready to pay yet." }, 503);
    }

    let rowId = existing?.id as string | undefined;
    if (!rowId) {
      const { data: row } = await sb.from("rz_invoices").insert({
        release_id: releaseId, kind: fields.kind, milestone_id: fields.milestoneId, amount_cents: fields.amount,
        currency: "CAD", status: "draft", due_on: fields.dueOn,
      }).select("id").single();
      rowId = row.id;
    }
    const idem = String(rowId).replace(/-/g, "");

    const email = fields.email;
    if (!email.includes("@")) return json({ error: "The project needs an email before Square can send an invoice" }, 400);

    let customerId = release.square_customer_id as string | null;
    if (!customerId) {
      const found = await square("/v2/customers/search", { query: { filter: { email_address: { exact: email } } } }, idem);
      customerId = found.customers?.[0]?.id || null;
      if (!customerId) {
        const made = await square("/v2/customers", { idempotency_key: idem.slice(0, 40), email_address: email, given_name: fields.title.slice(0, 40) }, idem);
        customerId = made.customer?.id;
      }
      if (customerId) await sb.from("releases").update({ square_customer_id: customerId }).eq("id", releaseId);
    }

    const location = squareLocationId(Deno.env.get("SQUARE_LOCATION_ID"));
    if (!location || !customerId) return json({ error: "Square location or customer is missing" }, 500);
    let orderId = existing?.square_order_id as string | undefined;
    if (!orderId) {
      const order = await square("/v2/orders", {
        idempotency_key: `${idem.slice(0, 40)}o`,
        order: {
          location_id: location,
          reference_id: rowId,
          customer_id: customerId,
          line_items: [{ name: fields.title, quantity: "1", base_price_money: { amount: fields.amount, currency: "CAD" } }],
        },
      }, idem);
      orderId = order.order?.id;
    }
    if (!hosted) {
      await sb.from("rz_invoices").update({
        square_order_id: orderId, status: "unpaid", kind: fields.kind, amount_cents: fields.amount,
      }).eq("id", rowId);
      return json({ invoice_id: rowId, order_id: orderId, public_url: null, status: "unpaid" });
    }
    const invoice = await square("/v2/invoices", {
      idempotency_key: `${idem.slice(0, 40)}i`,
      invoice: {
        location_id: location,
        order_id: orderId,
        primary_recipient: { customer_id: customerId },
        payment_requests: [{ request_type: "BALANCE", due_date: fields.dueOn || new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) }],
        delivery_method: "SHARE_MANUALLY",
        accepted_payment_methods: { card: true },
        title: fields.title,
        description: fields.description,
      },
    }, idem);
    const published = await square(`/v2/invoices/${invoice.invoice.id}/publish`, { version: invoice.invoice.version, idempotency_key: `${idem.slice(0, 40)}p` }, idem);
    const inv = published.invoice || invoice.invoice;
    // Keep the kind that was billed. A milestone must not be rewritten as full payment.
    await sb.from("rz_invoices").update({
      square_order_id: orderId, square_invoice_id: inv.id, square_invoice_version: inv.version,
      public_url: inv.public_url || null, status: "unpaid", kind: fields.kind, amount_cents: fields.amount,
    }).eq("id", rowId);
    return json({ invoice_id: rowId, public_url: inv.public_url || null, status: "unpaid" });
  } catch (e) {
    console.error("square-create-invoice", e);
    return json({ error: "Couldn't create the Square invoice" }, 500);
  }
});
