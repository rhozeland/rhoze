import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { resolveStubPeriod } from "../stubPeriod";

const migration = readFileSync("supabase/migrations/20261230040000_payroll_rates_vacation_opening.sql", "utf8");
const drizzle = readFileSync("drizzle/migrations/0068_payroll_rates_vacation_opening.sql", "utf8");

describe("imported pay stub dates", () => {
  it("uses stored period dates when a stub has no timesheet period", () => {
    const period = resolveStubPeriod({
      timesheet_period_id: null,
      period_start: "2026-11-02",
      period_end: "2026-11-15",
      statement_pay_date: "2026-11-20",
      paid_at: "2026-11-21",
    }, []);
    expect(period.label).toBe("Nov 2, 2026 to Nov 15, 2026");
    expect(period.pay_date).toBe("2026-11-20");
    expect(period.label).not.toContain("Payroll statement");
  });

  it("falls back to the pay date when period dates were not imported", () => {
    const period = resolveStubPeriod({ timesheet_period_id: null, paid_at: "2026-10-30" }, []);
    expect(period.label).toBe("Pay date Oct 30, 2026");
  });

  it("reads QuickBooks period keys on an imported stub", () => {
    const period = resolveStubPeriod({
      timesheet_period_id: null,
      breakdown: { qbo_period_start: "2026-10-01", qbo_period_end: "2026-10-14", qbo_pay_date: "2026-10-16" },
    }, []);
    expect(period.label).toBe("Oct 1, 2026 to Oct 14, 2026");
    expect(period.pay_date).toBe("2026-10-16");
  });
});

describe("private pay rates", () => {
  it("moves rates onto payroll profiles and locks the public columns", () => {
    expect(migration).toBe(drizzle);
    expect(migration).toContain("add column if not exists hourly_rate_cents");
    expect(migration).toContain("add column if not exists opening_vacation_balance_cents");
    expect(migration).toContain("add column if not exists period_start");
    expect(migration).toContain("pay rates live on the payroll profile");
    expect(migration).toContain("has_finance_access()");
  });
});
