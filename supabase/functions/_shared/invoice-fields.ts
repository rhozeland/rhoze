// Invoice fields the browser is allowed to influence. Clients never set price, email, or kind.

export type InvoiceKind = "full_upfront" | "milestone" | "change_order";

export type InvoiceFieldInput = {
  team: boolean;
  body: Record<string, unknown>;
  proposalPrice: number | null | undefined;
  proposalScope: string | null | undefined;
  releaseTitle: string | null | undefined;
  releaseEmail: string | null | undefined;
};

export type InvoiceFields = {
  kind: InvoiceKind;
  amount: number;
  email: string;
  title: string;
  description: string;
  dueOn: string | null;
  milestoneId: string | null;
};

/** Clients always pay the accepted proposal. Team may bill a milestone or a change order. */
export function deriveInvoiceFields(input: InvoiceFieldInput): InvoiceFields {
  const proposalAmount = Math.round(Number(input.proposalPrice || 0));
  const titleFromRelease = String(input.releaseTitle || "Project invoice").slice(0, 200);
  const emailFromRelease = String(input.releaseEmail || "");
  if (!input.team) {
    return {
      kind: "full_upfront",
      amount: proposalAmount,
      email: emailFromRelease,
      title: titleFromRelease,
      description: String(input.proposalScope || "Full payment, due up front.").slice(0, 500),
      dueOn: null,
      milestoneId: null,
    };
  }
  const kind: InvoiceKind = input.body.kind === "milestone" || input.body.kind === "change_order" ? input.body.kind : "full_upfront";
  const teamAmount = Math.round(Number(input.body.amount_cents || proposalAmount || 0));
  return {
    kind,
    amount: kind === "full_upfront" ? (proposalAmount || teamAmount) : teamAmount,
    email: String(input.body.email || emailFromRelease),
    title: String(input.body.title || titleFromRelease).slice(0, 200),
    description: String(input.body.description || input.proposalScope || "Full payment, due up front.").slice(0, 500),
    dueOn: input.body.due_on ? String(input.body.due_on).slice(0, 10) : null,
    milestoneId: input.body.milestone_id ? String(input.body.milestone_id) : null,
  };
}

/** A paid Square event may start the project only when the money matches the invoice. */
export function paidAmountMatches(expectedCents: number, paidCents: number) {
  return Number.isFinite(expectedCents) && Number.isFinite(paidCents) && expectedCents > 0 && paidCents === expectedCents;
}

export function paidCentsFromEvent(invoice: Record<string, unknown> | null | undefined, payment: Record<string, unknown> | null | undefined) {
  const requests = Array.isArray(invoice?.payment_requests) ? invoice?.payment_requests as { total_completed_amount_money?: { amount?: number } }[] : [];
  const fromInvoice = Number(requests[0]?.total_completed_amount_money?.amount || 0);
  const money = payment?.amount_money as { amount?: number } | undefined;
  const fromPayment = Number(money?.amount || payment?.total_completed_amount_money && (payment.total_completed_amount_money as { amount?: number }).amount || 0);
  return fromPayment || fromInvoice || 0;
}
