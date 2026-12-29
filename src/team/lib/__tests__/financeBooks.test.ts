import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  categoryTotals,
  monthlyTrend,
  parseFinanceImport,
  summarizeEntries,
  upcomingDueDates,
} from "../financeBooks";
import { PREVIEW_BILLS, PREVIEW_ENTRIES, PREVIEW_PROJECT_PAYMENTS, PREVIEW_RECEIVABLES, SAMPLE_IMPORT_CSV, SAMPLE_IMPORT_JSON } from "../financePreview";

const migration = readFileSync("supabase/migrations/20261229200000_finance_dashboard.sql", "utf8");
const drizzleMigration = readFileSync("drizzle/migrations/0061_finance_dashboard.sql", "utf8");

describe("finance books", () => {
  it("totals money in, money out, and net for a month", () => {
    const totals = summarizeEntries(PREVIEW_ENTRIES, "2026-12");
    expect(totals.money_in).toBe(312_000);
    expect(totals.money_out).toBe(6_450);
    expect(totals.net).toBe(305_550);
  });

  it("builds a monthly trend from 2023 onward", () => {
    const trend = monthlyTrend(PREVIEW_ENTRIES);
    expect(trend[0].month).toBe("2023-01");
    expect(trend.at(-1)?.month).toBe("2026-12");
  });

  it("groups categories for the selected month", () => {
    expect(categoryTotals(PREVIEW_ENTRIES, "in", "2023-01")[0]).toEqual({ category: "Design fees", amount_cents: 420_000 });
  });

  it("lists upcoming sample due dates without real client names", () => {
    const items = upcomingDueDates({
      bills: PREVIEW_BILLS,
      receivables: PREVIEW_RECEIVABLES,
      projectPayments: PREVIEW_PROJECT_PAYMENTS,
      today: "2026-12-29",
    });
    expect(items.some((item) => item.label.includes("Sample"))).toBe(true);
    expect(items.every((item) => !/jordan|fairstone|quickbooks online/i.test(item.label))).toBe(true);
  });
});

describe("finance import format", () => {
  it("reads the sample JSON books file", () => {
    const parsed = parseFinanceImport(SAMPLE_IMPORT_JSON, "books.json");
    expect(parsed.entries).toHaveLength(2);
    expect(parsed.entries[0].amount_cents).toBe(100_000);
    expect(parsed.balances.cash_on_hand_cents).toBe(120_000);
    expect(parsed.receivables[0].counterparty).toBe("Sample Client");
  });

  it("reads the sample CSV books file", () => {
    const parsed = parseFinanceImport(SAMPLE_IMPORT_CSV, "books.csv");
    expect(parsed.entries[1].direction).toBe("out");
    expect(parsed.bills[0].name).toBe("Sample hosting");
    expect(parsed.balances.cash_on_hand_cents).toBe(120_000);
  });

  it("rejects a row with no month or date", () => {
    expect(() => parseFinanceImport("kind,amount,direction,category\nentry,10,in,Design fees\n", "bad.csv")).toThrow(/month or date/);
  });
});

describe("finance migration", () => {
  it("gates books on the allowlist rather than the admin role", () => {
    expect(migration).toBe(drizzleMigration);
    expect(migration).toContain("create table if not exists public.finance_access");
    expect(migration).toContain("has_finance_access");
    expect(migration).toContain("finance_claim_owner");
    expect(migration).toContain("finance_assign_first_owner");
    expect(migration).toContain("force row level security");
    expect(migration).toContain("finance_open_project_payments");
    expect(migration).toContain("finance_payroll_months");
    expect(migration).not.toMatch(/@[a-z0-9.-]+\.[a-z]{2,}/i);
    expect(migration).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  });
});
