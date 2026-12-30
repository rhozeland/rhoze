// Checkout copy and button rules. Preview never looks like a live charge.

export type CheckoutPhase = "preview" | "unavailable" | "ready" | "pending" | "uncertain" | "failed" | "paid";

export function checkoutCopy(phase: CheckoutPhase, amount: string) {
  if (phase === "preview") return "Preview only. Payments are unavailable here.";
  if (phase === "unavailable") return "Card payments are not ready. Use the Square invoice.";
  if (phase === "pending") return "Processing…";
  if (phase === "uncertain") return "Checking payment status";
  if (phase === "failed") return "The payment did not go through. You can try again.";
  if (phase === "paid") return `Paid · ${amount}`;
  return "Full amount due before work begins.";
}

/** Preview and in-flight charges cannot start another payment. */
export function checkoutCanPay(phase: CheckoutPhase) {
  return phase === "ready" || phase === "failed";
}

export function checkoutCanInvoice(phase: CheckoutPhase) {
  return phase !== "preview" && phase !== "pending" && phase !== "paid";
}
