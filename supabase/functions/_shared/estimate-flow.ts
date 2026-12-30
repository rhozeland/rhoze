// Estimate and payment rules. The browser never names the amount Square charges.

export type LineItem = { label: string; description?: string; qty: number; unit_cents: number };

export type EstimateRow = {
  status?: string | null;
  price_cents?: number | null;
  valid_until?: string | null;
};

/** Line items add up in cents. Empty lines do not invent a price. */
export function estimateTotalCents(lines: LineItem[] | null | undefined, fallbackCents = 0) {
  const rows = Array.isArray(lines) ? lines : [];
  if (!rows.length) return Math.max(0, Math.round(Number(fallbackCents) || 0));
  return rows.reduce((sum, row) => {
    const qty = Math.max(0, Number(row.qty) || 0);
    const unit = Math.max(0, Math.round(Number(row.unit_cents) || 0));
    return sum + Math.round(qty * unit);
  }, 0);
}

/** Sending an estimate never creates a Square invoice. Approval is the first Square step. */
export function invoiceCreatedOnSend() {
  return false;
}

/** The client may approve only a sent estimate that has not expired. */
export function canApproveEstimate(opts: {
  owner: boolean;
  status: string | null | undefined;
  validUntil?: string | null;
  now?: Date;
}) {
  if (!opts.owner) return false;
  if (opts.status !== "sent") return false;
  if (!opts.validUntil) return true;
  const end = new Date(opts.validUntil.length === 10 ? `${opts.validUntil}T23:59:59` : opts.validUntil);
  if (Number.isNaN(end.getTime())) return true;
  return end.getTime() >= (opts.now || new Date()).getTime();
}

/** A Square invoice is allowed only after the client approved, or for a later team change order. */
export function canCreateUpfrontInvoice(opts: {
  team: boolean;
  owner: boolean;
  estimateStatus: string | null | undefined;
  releaseStatus: string | null | undefined;
}) {
  const approved = opts.estimateStatus === "accepted" || opts.estimateStatus === "approved"
    || opts.releaseStatus === "accepted";
  if (opts.team) return approved;
  return opts.owner && approved;
}

/** Clients never override the stored invoice amount. */
export function paymentAmountCents(invoiceAmount: number, clientSentAmount?: unknown) {
  void clientSentAmount;
  const amount = Math.round(Number(invoiceAmount) || 0);
  return amount >= 100 ? amount : 0;
}

/** Approval creates a Square order only. The hosted invoice waits until the client asks. */
export function approvalCreatesHostedInvoice() {
  return false;
}

export function estimateStatusLabel(status: string | null | undefined) {
  if (status === "draft") return "Draft";
  if (status === "sent") return "Estimate sent";
  if (status === "revision_requested") return "Changes requested";
  if (status === "accepted" || status === "approved") return "Approved";
  if (status === "expired") return "Expired";
  return "No estimate";
}
