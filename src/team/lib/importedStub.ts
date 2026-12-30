// Imported QuickBooks stubs and portal-generated stubs share one branded statement.
// Imported rows keep a different shape: commission sits in flat_cents, income tax
// sits in fed_tax_cents, reimbursements sit in expense_cents, and some have no period id.

export function isImportedStub(stub: {
  source?: string | null;
  timesheet_period_id?: string | null;
  breakdown?: { qbo_period_start?: string; source?: string; [key: string]: unknown } | null;
} | null | undefined) {
  if (!stub) return false;
  if (stub.source === "quickbooks") return true;
  if (stub.source === "portal") return false;
  if (stub.breakdown?.source === "quickbooks" || stub.breakdown?.qbo_period_start) return true;
  // A leftover empty row with no period is not a QuickBooks import.
  return false;
}

export function stubYear(stub: { paid_at?: string | null; statement_pay_date?: string | null; created_at?: string | null; period_end?: string | null }) {
  const raw = stub.statement_pay_date || stub.paid_at || stub.period_end || stub.created_at || "";
  const year = String(raw).slice(0, 4);
  return /^\d{4}$/.test(year) ? year : "Unknown";
}

export function groupStubsByYear<T extends { paid_at?: string | null; statement_pay_date?: string | null; created_at?: string | null; period_end?: string | null }>(stubs: T[]) {
  const groups = new Map<string, T[]>();
  stubs.forEach((stub) => {
    const year = stubYear(stub);
    const list = groups.get(year) ?? [];
    list.push(stub);
    groups.set(year, list);
  });
  return [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]));
}

/** Combined income tax when QuickBooks stored the whole amount in federal tax. */
export function importedIncomeTaxCents(stub: { fed_tax_cents?: number | null; prov_tax_cents?: number | null }) {
  return (Number(stub.fed_tax_cents) || 0) + (Number(stub.prov_tax_cents) || 0);
}

export function vacationBalanceCents(stub: {
  vacation_accrued_cents?: number | null;
  vacation_payout_cents?: number | null;
  ytd?: { vacation_balance_cents?: number | null; opening_vacation_balance_cents?: number | null; [key: string]: unknown } | null;
  breakdown?: { opening_vacation_balance_cents?: number | null; vacation_balance_cents?: number | null; [key: string]: unknown } | null;
}, openingFallback = 0) {
  if (stub.ytd?.vacation_balance_cents != null) return Number(stub.ytd.vacation_balance_cents) || 0;
  if (stub.breakdown?.vacation_balance_cents != null) return Number(stub.breakdown.vacation_balance_cents) || 0;
  const opening = Number(stub.breakdown?.opening_vacation_balance_cents ?? stub.ytd?.opening_vacation_balance_cents ?? openingFallback) || 0;
  return Math.max(0, opening + (Number(stub.vacation_accrued_cents) || 0) - (Number(stub.vacation_payout_cents) || 0));
}
