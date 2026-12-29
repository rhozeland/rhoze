/**
 * Fake books for local preview and tests. Names and amounts are invented.
 * Preview never writes to the database.
 */
import type { FinanceBill, FinanceBooks, FinanceEntry, FinanceReceivable, PayrollMonth, ProjectReceivable } from "./financeBooks";

export const PREVIEW_BOOKS: FinanceBooks = {
  cash_on_hand_cents: 1_842_055,
  cash_on_hand_as_of: "2026-12-28",
  hst_set_aside_cents: 126_400,
  hst_set_aside_as_of: "2026-12-28",
  cra_corporate_balance_cents: 0,
  cra_corporate_as_of: "2026-12-15",
  cra_payroll_balance_cents: 48_250,
  cra_payroll_as_of: "2026-12-15",
  cra_hst_balance_cents: 32_100,
  cra_hst_as_of: "2026-12-15",
  books_as_of: "2026-12-28",
  last_source: "sample-quickbooks-export",
  last_updated_at: "2026-12-28T16:00:00.000Z",
};

export const PREVIEW_ENTRIES: FinanceEntry[] = [
  { id: "e1", entry_kind: "monthly", period_month: "2023-01", entry_date: null, direction: "in", category: "Design fees", amount_cents: 420_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e2", entry_kind: "monthly", period_month: "2023-01", entry_date: null, direction: "out", category: "Software", amount_cents: 18_400, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e3", entry_kind: "monthly", period_month: "2023-01", entry_date: null, direction: "out", category: "Rent", amount_cents: 95_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e4", entry_kind: "monthly", period_month: "2023-06", entry_date: null, direction: "in", category: "Design fees", amount_cents: 510_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e5", entry_kind: "monthly", period_month: "2023-06", entry_date: null, direction: "out", category: "Contractors", amount_cents: 140_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e6", entry_kind: "monthly", period_month: "2024-03", entry_date: null, direction: "in", category: "Workshops", amount_cents: 180_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e7", entry_kind: "monthly", period_month: "2024-03", entry_date: null, direction: "in", category: "Design fees", amount_cents: 390_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e8", entry_kind: "monthly", period_month: "2024-03", entry_date: null, direction: "out", category: "Software", amount_cents: 22_100, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e9", entry_kind: "monthly", period_month: "2024-11", entry_date: null, direction: "in", category: "Design fees", amount_cents: 640_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e10", entry_kind: "monthly", period_month: "2024-11", entry_date: null, direction: "out", category: "Payroll", amount_cents: 210_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e11", entry_kind: "monthly", period_month: "2025-08", entry_date: null, direction: "in", category: "Design fees", amount_cents: 575_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e12", entry_kind: "monthly", period_month: "2025-08", entry_date: null, direction: "out", category: "Rent", amount_cents: 98_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e13", entry_kind: "monthly", period_month: "2026-11", entry_date: null, direction: "in", category: "Design fees", amount_cents: 488_000, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e14", entry_kind: "monthly", period_month: "2026-11", entry_date: null, direction: "out", category: "Software", amount_cents: 24_800, counterparty: null, memo: null, source: "sample-quickbooks-export" },
  { id: "e15", entry_kind: "monthly", period_month: "2026-12", entry_date: null, direction: "in", category: "Design fees", amount_cents: 312_000, counterparty: null, memo: null, source: "manual" },
  { id: "e16", entry_kind: "transaction", period_month: "2026-12", entry_date: "2026-12-18", direction: "out", category: "Supplies", amount_cents: 6_450, counterparty: "Sample Paper Co", memo: "Studio paper", source: "manual" },
  { id: "e17", entry_kind: "monthly", period_month: "2026-12", entry_date: null, direction: "out", category: "Software", amount_cents: -2_400, counterparty: null, memo: "Sample refund", source: "sample-quickbooks-export" },
];

export const PREVIEW_RECEIVABLES: FinanceReceivable[] = [
  { id: "r1", counterparty: "Northwind Sample Ltd", label: "Brand workshop", amount_cents: 180_000, due_date: "2027-01-08", status: "open", source: "sample-quickbooks-export" },
  { id: "r2", counterparty: "Sample Gallery", label: "Exhibit graphics", amount_cents: 95_000, due_date: "2027-01-06", status: "open", source: "manual" },
];

export const PREVIEW_PROJECT_PAYMENTS: ProjectReceivable[] = [
  { id: "p1", project_title: "Sample lookbook", label: "Final invoice", amount_cents: 240_000, due_date: "2027-01-15" },
];

export const PREVIEW_BILLS: FinanceBill[] = [
  { id: "b0", name: "Sample phone line", amount_cents: 6_200, cadence: "monthly", next_due_date: "2026-12-20", category: "Phone", active: true, source: "manual" },
  { id: "b1", name: "Sample cloud hosting", amount_cents: 4_800, cadence: "monthly", next_due_date: "2027-01-03", category: "Software", active: true, source: "manual" },
  { id: "b2", name: "Sample design suite", amount_cents: 8_900, cadence: "monthly", next_due_date: "2027-01-12", category: "Software", active: true, source: "manual" },
  { id: "b3", name: "Studio rent", amount_cents: 98_000, cadence: "monthly", next_due_date: "2027-01-01", category: "Rent", active: true, source: "manual" },
  { id: "b4", name: "Sample domain renewal", amount_cents: 2_200, cadence: "yearly", next_due_date: null, category: "Software", active: true, source: "manual" },
];

export const PREVIEW_PAYROLL: PayrollMonth[] = [
  { month: "2026-11", gross_cents: 210_000, net_cents: 168_000, employer_cost_cents: 228_400, stub_count: 2 },
  { month: "2026-12", gross_cents: 196_500, net_cents: 157_200, employer_cost_cents: 214_120, stub_count: 2 },
];

export const SAMPLE_IMPORT_JSON = `{
  "source": "quickbooks-export",
  "as_of": "2026-12-01",
  "balances": {
    "cash_on_hand": { "amount": 1200.00, "as_of": "2026-12-28" },
    "hst_set_aside": 80.00,
    "cra_corporate": 0,
    "cra_payroll": 45.10,
    "cra_hst": 12.00
  },
  "entries": [
    { "month": "2023-01", "direction": "in", "category": "Design fees", "amount": 1000.00 },
    { "month": "2023-01", "direction": "out", "category": "Software", "amount": -40.00 }
  ],
  "receivables": [
    { "counterparty": "Sample Client", "label": "Invoice 12", "amount": 250.00, "due_date": "2027-01-10", "status": "open" }
  ],
  "bills": [
    { "name": "Sample hosting", "amount": 18.00, "cadence": "monthly", "next_due_date": "2027-01-03" }
  ]
}`;

export const SAMPLE_IMPORT_CSV = `kind,month,date,direction,category,amount,counterparty,label,due_date,cadence,status,memo,as_of
entry,2023-01,,in,Design fees,1000.00,,,,,,,
entry,2023-01,,out,Software,-40.00,,,,,,,
entry,,2026-12-18,out,Supplies,64.50,Sample Paper Co,,,,,Studio paper,
receivable,,,,Invoice,250.00,Sample Client,Invoice 12,2027-01-10,,open,,
bill,,,,,18.00,,Sample hosting,2027-01-03,monthly,,,
balance,,,,cash_on_hand,1200.00,,,,,,,2026-12-28
`;
