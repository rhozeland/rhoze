export const formatCents = (cents: number | null | undefined) => {
  const n = (cents ?? 0) / 100;
  return n.toLocaleString("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: 2 });
};

export const toCents = (val: string | number) => {
  const n = typeof val === "string" ? parseFloat(val) : val;
  if (Number.isNaN(n)) return 0;
  return Math.round(n * 100);
};

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
// Postgres date columns sometimes arrive as midnight UTC. Treat those as the stored calendar day.
const DATE_MIDNIGHT_UTC = /^(\d{4})-(\d{2})-(\d{2})T00:00:00(?:\.0+)?(?:Z|[+-]00:00)$/;

/** Read a date-only value as a local calendar day so Toronto does not show yesterday. */
export function parseCalendarDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const raw = String(value).trim();
  const dateOnly = DATE_ONLY.exec(raw) || DATE_MIDNIGHT_UTC.exec(raw);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    return new Date(year, month - 1, day);
  }
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Local YYYY-MM-DD for a Date, without converting through UTC. */
export function calendarIso(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const formatDate = (d: string | null | undefined) => {
  if (!d) return "No date";
  const parsed = parseCalendarDate(d);
  if (!parsed) return "No date";
  return parsed.toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
};

/** Turn 2026-12 into Dec 2026 for finance month pickers and payroll rows. */
export function formatMonth(value: string | null | undefined) {
  if (!value) return "";
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return value;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);
  return date.toLocaleDateString("en-CA", { month: "short", year: "numeric" });
}

/** Imported stubs may store dollars in net_amount while net_cents is still 0. */
export function stubNetCents(stub: { net_cents?: number | null; net_amount?: number | null } | null | undefined) {
  if (!stub) return 0;
  if (stub.net_cents) return stub.net_cents;
  if (stub.net_amount) return Math.round(Number(stub.net_amount) * 100);
  return stub.net_cents ?? 0;
}

export function stubGrossCents(stub: { gross_cents?: number | null; gross_amount?: number | null }) {
  if (stub.gross_cents) return stub.gross_cents;
  if (stub.gross_amount) return Math.round(Number(stub.gross_amount) * 100);
  return stub.gross_cents ?? 0;
}

/** Older stubs kept dollars in gross_amount / net_amount while the cents columns stayed 0. */
export function withStubAmounts<T extends { gross_cents?: number | null; gross_amount?: number | null; net_cents?: number | null; net_amount?: number | null }>(stub: T): T {
  return { ...stub, gross_cents: stubGrossCents(stub), net_cents: stubNetCents(stub) };
}

/** Calendar day in Toronto, so an evening timesheet does not jump to tomorrow UTC. */
export function torontoToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** An empty stub has no pay and no period. Today should skip it. */
export function isEmptyPayStub(stub: {
  net_cents?: number | null;
  net_amount?: number | null;
  gross_cents?: number | null;
  gross_amount?: number | null;
  timesheet_period_id?: string | null;
  period_start?: string | null;
  statement_pay_date?: string | null;
} | null | undefined) {
  if (!stub) return true;
  const hasPeriod = !!(stub.timesheet_period_id || stub.period_start || stub.statement_pay_date);
  return stubNetCents(stub) === 0 && stubGrossCents(stub) === 0 && !hasPeriod;
}

/** Newest stub that actually records pay. Empty leftovers do not count. */
export function latestRealPayStub<T extends Parameters<typeof isEmptyPayStub>[0]>(stubs: T[] | null | undefined): T | null {
  return (stubs ?? []).find((stub) => !isEmptyPayStub(stub)) ?? null;
}
