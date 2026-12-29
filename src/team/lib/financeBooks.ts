/**
 * Company books helpers. Amounts stay in cents. Sample fixtures live in financePreview.ts
 * and never ship real QuickBooks figures.
 */

export type FinanceDirection = "in" | "out";
export type FinanceEntryKind = "monthly" | "transaction";

export type FinanceEntry = {
  id: string;
  entry_kind: FinanceEntryKind;
  period_month: string | null;
  entry_date: string | null;
  direction: FinanceDirection;
  category: string;
  amount_cents: number;
  counterparty: string | null;
  memo: string | null;
  source: string;
};

export type FinanceReceivable = {
  id: string;
  counterparty: string;
  label: string;
  amount_cents: number;
  due_date: string | null;
  status: "open" | "paid";
  source: string;
};

export type FinanceBill = {
  id: string;
  name: string;
  amount_cents: number;
  cadence: "weekly" | "monthly" | "yearly" | "once";
  next_due_date: string | null;
  category: string | null;
  active: boolean;
  source: string;
};

export type FinanceBooks = {
  cash_on_hand_cents: number;
  cash_on_hand_as_of: string | null;
  hst_set_aside_cents: number;
  hst_set_aside_as_of: string | null;
  cra_corporate_balance_cents: number;
  cra_corporate_as_of: string | null;
  cra_payroll_balance_cents: number;
  cra_payroll_as_of: string | null;
  cra_hst_balance_cents: number;
  cra_hst_as_of: string | null;
  books_as_of: string | null;
  last_source: string;
  last_updated_at: string | null;
};

export type ProjectReceivable = {
  id: string;
  project_title: string | null;
  label: string;
  amount_cents: number;
  due_date: string | null;
};

export type PayrollMonth = {
  month: string;
  gross_cents: number;
  net_cents: number;
  employer_cost_cents: number;
  stub_count: number;
};

export type BalanceSnapshot = { cents: number; as_of: string | null };

export type MonthPoint = { month: string; money_in: number; money_out: number; net: number };

/** Month key for a ledger row: monthly imports use period_month, later entries use the date. */
export function entryMonth(entry: Pick<FinanceEntry, "period_month" | "entry_date">): string | null {
  if (entry.period_month) return entry.period_month;
  if (entry.entry_date) return entry.entry_date.slice(0, 7);
  return null;
}

export function summarizeEntries(entries: FinanceEntry[], month?: string) {
  let moneyIn = 0;
  let moneyOut = 0;
  for (const entry of entries) {
    if (month && entryMonth(entry) !== month) continue;
    if (entry.direction === "in") moneyIn += entry.amount_cents;
    else moneyOut += entry.amount_cents;
  }
  return { money_in: moneyIn, money_out: moneyOut, net: moneyIn - moneyOut };
}

export function monthlyTrend(entries: FinanceEntry[]): MonthPoint[] {
  const map = new Map<string, MonthPoint>();
  for (const entry of entries) {
    const month = entryMonth(entry);
    if (!month) continue;
    const point = map.get(month) ?? { month, money_in: 0, money_out: 0, net: 0 };
    if (entry.direction === "in") point.money_in += entry.amount_cents;
    else point.money_out += entry.amount_cents;
    point.net = point.money_in - point.money_out;
    map.set(month, point);
  }
  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
}

export function categoryTotals(entries: FinanceEntry[], direction: FinanceDirection, month?: string) {
  const map = new Map<string, number>();
  for (const entry of entries) {
    if (entry.direction !== direction) continue;
    if (month && entryMonth(entry) !== month) continue;
    map.set(entry.category, (map.get(entry.category) ?? 0) + entry.amount_cents);
  }
  return [...map.entries()]
    .map(([category, amount_cents]) => ({ category, amount_cents }))
    .sort((a, b) => b.amount_cents - a.amount_cents);
}

export function openReceivableTotal(rows: { amount_cents: number; status?: string }[]) {
  return rows.reduce((sum, row) => sum + (row.status && row.status !== "open" ? 0 : row.amount_cents), 0);
}

export type UpcomingItem = {
  id: string;
  label: string;
  amount_cents: number;
  due_date: string | null;
  overdue: boolean;
  kind: "bill" | "receivable" | "project" | "payroll";
};

export function upcomingDueDates(opts: {
  bills: FinanceBill[];
  receivables: FinanceReceivable[];
  projectPayments: ProjectReceivable[];
  payrollDue?: { month: string; due_date: string; amount_cents: number } | null;
  today: string;
  withinDays?: number;
}): UpcomingItem[] {
  const horizon = opts.withinDays ?? 45;
  const end = addDays(opts.today, horizon);
  const items: UpcomingItem[] = [];
  for (const bill of opts.bills) {
    if (!bill.active) continue;
    // Undated bills stay visible. Overdue bills stay visible and sort above upcoming ones.
    if (bill.next_due_date && bill.next_due_date > end) continue;
    items.push({
      id: `bill-${bill.id}`,
      label: bill.name,
      amount_cents: bill.amount_cents,
      due_date: bill.next_due_date,
      overdue: !!bill.next_due_date && bill.next_due_date < opts.today,
      kind: "bill",
    });
  }
  for (const row of opts.receivables) {
    if (row.status !== "open" || !row.due_date) continue;
    if (row.due_date > end) continue;
    items.push({
      id: `recv-${row.id}`,
      label: `${row.counterparty} · ${row.label}`,
      amount_cents: row.amount_cents,
      due_date: row.due_date,
      overdue: row.due_date < opts.today,
      kind: "receivable",
    });
  }
  for (const row of opts.projectPayments) {
    if (!row.due_date || row.due_date > end) continue;
    items.push({
      id: `proj-${row.id}`,
      label: `${row.project_title || "Project"} · ${row.label}`,
      amount_cents: row.amount_cents,
      due_date: row.due_date,
      overdue: row.due_date < opts.today,
      kind: "project",
    });
  }
  if (opts.payrollDue && opts.payrollDue.due_date <= end) {
    items.push({
      id: `payroll-${opts.payrollDue.month}`,
      label: `CRA payroll remittance · ${opts.payrollDue.month}`,
      amount_cents: opts.payrollDue.amount_cents,
      due_date: opts.payrollDue.due_date,
      overdue: opts.payrollDue.due_date < opts.today,
      kind: "payroll",
    });
  }
  return items.sort((a, b) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    if (!a.due_date && b.due_date) return 1;
    if (a.due_date && !b.due_date) return -1;
    return (a.due_date || "").localeCompare(b.due_date || "") || a.label.localeCompare(b.label);
  });
}

function addDays(iso: string, days: number) {
  const [year, month, day] = iso.slice(0, 10).split("-").map(Number);
  const date = new Date(year, month - 1, day + days);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function dollarsToCents(value: string | number): number {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Amount must be a number");
    return Math.round(value * 100);
  }
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!cleaned) throw new Error("Amount is missing");
  const n = Number(cleaned);
  if (!Number.isFinite(n)) throw new Error(`Amount is not a number: ${value}`);
  return Math.round(n * 100);
}

export type ParsedImport = {
  source_label: string;
  as_of: string | null;
  balances: Partial<{
    cash_on_hand: BalanceSnapshot;
    hst_set_aside: BalanceSnapshot;
    cra_corporate: BalanceSnapshot;
    cra_payroll: BalanceSnapshot;
    cra_hst: BalanceSnapshot;
  }>;
  entries: Omit<FinanceEntry, "id">[];
  receivables: Omit<FinanceReceivable, "id">[];
  bills: Omit<FinanceBill, "id">[];
};

const MONTH_RE = /^[0-9]{4}-(0[1-9]|1[0-2])$/;
const DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

/** Parse a Rhozeland books file. CSV is a flat sheet; JSON can carry every section at once. */
export function parseFinanceImport(raw: string, filename: string): ParsedImport {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error("The file is empty");
  if (filename.toLowerCase().endsWith(".json") || trimmed.startsWith("{")) return parseJsonImport(trimmed);
  return parseCsvImport(trimmed);
}

function parseJsonImport(raw: string): ParsedImport {
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error("JSON could not be read");
  }
  const entries = Array.isArray(data.entries) ? data.entries.map((row: any, i: number) => normalizeEntry(row, i + 1)) : [];
  const receivables = Array.isArray(data.receivables) ? data.receivables.map((row: any, i: number) => normalizeReceivable(row, i + 1)) : [];
  const bills = Array.isArray(data.bills) ? data.bills.map((row: any, i: number) => normalizeBill(row, i + 1)) : [];
  const fileAsOf = data.as_of ? String(data.as_of) : null;
  if (fileAsOf && !DATE_RE.test(fileAsOf)) throw new Error("as_of must be YYYY-MM-DD");
  const balances: ParsedImport["balances"] = {};
  if (data.balances && typeof data.balances === "object") {
    if (data.balances.cash_on_hand != null) balances.cash_on_hand = readBalance(data.balances.cash_on_hand, fileAsOf);
    if (data.balances.hst_set_aside != null) balances.hst_set_aside = readBalance(data.balances.hst_set_aside, fileAsOf);
    if (data.balances.cra_corporate != null) balances.cra_corporate = readBalance(data.balances.cra_corporate, fileAsOf);
    if (data.balances.cra_payroll != null) balances.cra_payroll = readBalance(data.balances.cra_payroll, fileAsOf);
    if (data.balances.cra_hst != null) balances.cra_hst = readBalance(data.balances.cra_hst, fileAsOf);
  }
  if (!entries.length && !receivables.length && !bills.length && !Object.keys(balances).length) {
    throw new Error("JSON needs entries, receivables, bills, or balances");
  }
  return {
    source_label: String(data.source || "json-import"),
    as_of: fileAsOf,
    balances,
    entries,
    receivables,
    bills,
  };
}

function parseCsvImport(raw: string): ParsedImport {
  const rows = parseCsv(raw);
  if (rows.length < 2) throw new Error("CSV needs a header row and at least one data row");
  const header = rows[0].map((cell) => cell.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);
  if (idx("kind") < 0 || idx("amount") < 0) throw new Error("CSV header must include kind and amount");
  const entries: ParsedImport["entries"] = [];
  const receivables: ParsedImport["receivables"] = [];
  const bills: ParsedImport["bills"] = [];
  const balances: ParsedImport["balances"] = {};
  let fileAsOf: string | null = null;
  for (let r = 1; r < rows.length; r++) {
    const cells = rows[r];
    if (cells.every((cell) => !cell.trim())) continue;
    const get = (name: string) => {
      const i = idx(name);
      return i >= 0 ? (cells[i] ?? "").trim() : "";
    };
    const kind = get("kind").toLowerCase();
    const line = r + 1;
    const rowAsOf = get("as_of");
    if (rowAsOf) {
      if (!DATE_RE.test(rowAsOf)) throw new Error(`Line ${line}: as_of must be YYYY-MM-DD`);
      if (!fileAsOf) fileAsOf = rowAsOf;
    }
    if (kind === "entry") {
      entries.push(normalizeEntry({
        month: get("month"),
        date: get("date"),
        direction: get("direction"),
        category: get("category"),
        amount: get("amount"),
        counterparty: get("counterparty"),
        memo: get("memo"),
      }, line));
    } else if (kind === "receivable") {
      receivables.push(normalizeReceivable({
        counterparty: get("counterparty"),
        label: get("label") || get("category"),
        amount: get("amount"),
        due_date: get("due_date"),
        status: get("status") || "open",
      }, line));
    } else if (kind === "bill") {
      bills.push(normalizeBill({
        name: get("label") || get("category") || get("counterparty"),
        amount: get("amount"),
        cadence: get("cadence") || "monthly",
        next_due_date: get("due_date"),
        category: get("category"),
      }, line));
    } else if (kind === "balance") {
      const key = (get("category") || get("label")).toLowerCase().replace(/\s+/g, "_");
      const cents = dollarsToCents(get("amount"));
      const asOf = get("as_of") || get("date") || fileAsOf;
      if (asOf && !DATE_RE.test(asOf)) throw new Error(`Line ${line}: as_of must be YYYY-MM-DD`);
      const snap = { cents, as_of: asOf || null };
      if (key === "cash_on_hand" || key === "cash") balances.cash_on_hand = snap;
      else if (key === "hst_set_aside" || key === "hst") balances.hst_set_aside = snap;
      else if (key === "cra_corporate") balances.cra_corporate = snap;
      else if (key === "cra_payroll") balances.cra_payroll = snap;
      else if (key === "cra_hst") balances.cra_hst = snap;
      else throw new Error(`Line ${line}: unknown balance category`);
    } else {
      throw new Error(`Line ${line}: kind must be entry, receivable, bill, or balance`);
    }
  }
  return { source_label: "csv-import", as_of: fileAsOf, balances, entries, receivables, bills };
}

function normalizeEntry(row: any, line: number): Omit<FinanceEntry, "id"> {
  const direction = String(row.direction || "").toLowerCase();
  if (direction !== "in" && direction !== "out") throw new Error(`Line ${line}: direction must be in or out`);
  const category = String(row.category || "").trim();
  if (!category) throw new Error(`Line ${line}: category is required`);
  const month = row.month ? String(row.month).trim() : "";
  const date = row.date ? String(row.date).trim() : "";
  if (month && !MONTH_RE.test(month)) throw new Error(`Line ${line}: month must be YYYY-MM`);
  if (date && !DATE_RE.test(date)) throw new Error(`Line ${line}: date must be YYYY-MM-DD`);
  if (!month && !date) throw new Error(`Line ${line}: entry needs month or date`);
  const amount_cents = dollarsToCents(row.amount);
  const monthly = !!(month && !date);
  // Monthly QuickBooks totals can be negative when a refund or credit lands in that category.
  if (!monthly && amount_cents < 0) throw new Error(`Line ${line}: dated amounts cannot be negative`);
  return {
    entry_kind: monthly ? "monthly" : "transaction",
    period_month: month || (date ? date.slice(0, 7) : null),
    entry_date: date || null,
    direction,
    category,
    amount_cents,
    counterparty: row.counterparty ? String(row.counterparty) : null,
    memo: row.memo ? String(row.memo) : null,
    source: "import",
  };
}

function normalizeReceivable(row: any, line: number): Omit<FinanceReceivable, "id"> {
  const counterparty = String(row.counterparty || "").trim();
  const label = String(row.label || "").trim();
  if (!counterparty || !label) throw new Error(`Line ${line}: receivable needs counterparty and label`);
  const due = row.due_date ? String(row.due_date).trim() : "";
  if (due && !DATE_RE.test(due)) throw new Error(`Line ${line}: due_date must be YYYY-MM-DD`);
  const status = String(row.status || "open").toLowerCase() === "paid" ? "paid" : "open";
  return {
    counterparty,
    label,
    amount_cents: dollarsToCents(row.amount),
    due_date: due || null,
    status,
    source: "import",
  };
}

function normalizeBill(row: any, line: number): Omit<FinanceBill, "id"> {
  const name = String(row.name || "").trim();
  if (!name) throw new Error(`Line ${line}: bill needs a name`);
  const cadence = String(row.cadence || "monthly").toLowerCase();
  if (!["weekly", "monthly", "yearly", "once"].includes(cadence)) throw new Error(`Line ${line}: cadence must be weekly, monthly, yearly, or once`);
  const due = row.next_due_date || row.due_date;
  const dueStr = due ? String(due).trim() : "";
  if (dueStr && !DATE_RE.test(dueStr)) throw new Error(`Line ${line}: due date must be YYYY-MM-DD`);
  return {
    name,
    amount_cents: dollarsToCents(row.amount),
    cadence: cadence as FinanceBill["cadence"],
    next_due_date: dueStr || null,
    category: row.category ? String(row.category) : null,
    active: row.active !== false,
    source: "import",
  };
}

/** Tiny CSV reader that keeps quoted commas together. */
export function parseCsv(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (quoted) {
      if (ch === '"') {
        if (raw[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (ch !== "\r") cell += ch;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function monthlySourceKey(entry: Pick<FinanceEntry, "period_month" | "direction" | "category">) {
  return `monthly:${entry.period_month}:${entry.direction}:${entry.category}`;
}

/** Stable key so re-importing the same dated row updates it instead of adding a second copy. */
export function transactionSourceKey(entry: Pick<FinanceEntry, "entry_date" | "direction" | "category" | "amount_cents" | "counterparty" | "memo">) {
  return `txn:${entry.entry_date}:${entry.direction}:${entry.category}:${entry.amount_cents}:${entry.counterparty || ""}:${entry.memo || ""}`;
}

function readBalance(value: unknown, fallbackAsOf: string | null): BalanceSnapshot {
  if (value && typeof value === "object" && "amount" in (value as object)) {
    const row = value as { amount: string | number; as_of?: string };
    const asOf = row.as_of ? String(row.as_of) : fallbackAsOf;
    if (asOf && !DATE_RE.test(asOf)) throw new Error("balance as_of must be YYYY-MM-DD");
    return { cents: dollarsToCents(row.amount), as_of: asOf };
  }
  return { cents: dollarsToCents(value as string | number), as_of: fallbackAsOf };
}

/** Turn parsed balances into the finance_books columns the dashboard stores. */
export function booksPatchFromImport(parsed: ParsedImport) {
  const patch: Record<string, string | number | null> = {};
  const map: [keyof ParsedImport["balances"], string, string][] = [
    ["cash_on_hand", "cash_on_hand_cents", "cash_on_hand_as_of"],
    ["hst_set_aside", "hst_set_aside_cents", "hst_set_aside_as_of"],
    ["cra_corporate", "cra_corporate_balance_cents", "cra_corporate_as_of"],
    ["cra_payroll", "cra_payroll_balance_cents", "cra_payroll_as_of"],
    ["cra_hst", "cra_hst_balance_cents", "cra_hst_as_of"],
  ];
  for (const [key, centsCol, asOfCol] of map) {
    const snap = parsed.balances[key];
    if (!snap) continue;
    patch[centsCol] = snap.cents;
    patch[asOfCol] = snap.as_of;
  }
  if (parsed.as_of) patch.books_as_of = parsed.as_of;
  return patch;
}
