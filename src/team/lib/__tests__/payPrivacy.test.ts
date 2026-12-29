import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canSeePay } from "../payPrivacy";

const migration = readFileSync("supabase/migrations/20261229270000_pay_privacy_avatars.sql", "utf8");
const drizzle = readFileSync("drizzle/migrations/0067_pay_privacy_avatars.sql", "utf8");
const prior = readFileSync("supabase/migrations/20261229260000_payroll_finance_privacy.sql", "utf8");

describe("pay privacy", () => {
  it("lets a person see only their own pay unless they have finance access", () => {
    expect(canSeePay({ viewerId: "alex", subjectId: "alex", hasFinance: false })).toBe(true);
    expect(canSeePay({ viewerId: "admin-no-finance", subjectId: "alex", hasFinance: false })).toBe(false);
    expect(canSeePay({ viewerId: "finance", subjectId: "alex", hasFinance: true })).toBe(true);
  });

  it("hides profile pay columns and blocks an admin without finance from changing them", () => {
    expect(migration).toBe(drizzle);
    expect(migration).toContain("revoke select (hourly_rate_cents, wage, payment_method, payment_email)");
    expect(migration).toContain("raise exception 'pay is private'");
    expect(migration).toContain("profile_pay_roster");
    expect(migration).toContain("timesheet_entry_pay");
    expect(migration).toContain("revoke select (rate_amount_cents, expense_cents)");
    expect(migration).toContain("timesheet_entries_pay");
    expect(migration).toContain("has_finance_access()");
    expect(migration).not.toContain("has_role(auth.uid(), 'admin')");
    expect(prior).toContain("pay_stubs_read_own_or_finance");
    expect(prior).toContain("user_id = (select auth.uid()) or public.has_finance_access()");
  });
});
