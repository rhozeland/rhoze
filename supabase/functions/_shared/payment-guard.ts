// Payment safety rules. A decline, a second tab, or a late cancel must not lose the bill.

export function canStartInPagePay(row: { status?: string | null; square_invoice_id?: string | null; pay_lock_at?: string | null }, now = Date.now()) {
  if (row.status === "paid") return { ok: false, reason: "paid" as const };
  // A hosted invoice owns the Square order. In-page pay stays off so we never cancel that invoice.
  if (row.square_invoice_id) return { ok: false, reason: "hosted" as const };
  if (row.pay_lock_at) {
    const locked = new Date(row.pay_lock_at).getTime();
    if (Number.isFinite(locked) && now - locked < 2 * 60 * 1000) return { ok: false, reason: "locked" as const };
  }
  return { ok: true, reason: "ready" as const };
}

/** A canceled or unpaid webhook must never undo a confirmed payment. */
export function webhookMayWriteStatus(current: string | null | undefined, next: string | null | undefined) {
  if (!next) return false;
  if (current === "paid" && next !== "paid" && next !== "refunded") return false;
  return true;
}

export function declineLeavesPayable(statusAfterDecline: string | null | undefined) {
  return statusAfterDecline !== "paid" && statusAfterDecline !== "canceled";
}

export function visibleInvoice(row: { amount_cents?: number | null; kind?: string | null }) {
  const amount = Number(row.amount_cents || 0);
  if (amount <= 0) return false;
  return true;
}

export function paymentIdempotencyKey(invoiceId: string) {
  return String(invoiceId || "").replace(/-/g, "").slice(0, 40) + "c";
}
