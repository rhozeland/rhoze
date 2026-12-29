import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const migration = readFileSync("supabase/migrations/20261230020000_payroll_finance_privacy.sql", "utf8");
const drizzle = readFileSync("drizzle/migrations/0066_payroll_finance_privacy.sql", "utf8");

describe("payroll finance privacy", () => {
  it("limits other people's pay data to finance access", () => {
    expect(migration).toBe(drizzle);
    expect(migration).toContain("has_finance_access()");
    expect(migration).toContain("pay_stubs_read_own_or_finance");
    expect(migration).toContain("payroll_profiles_read_own_or_finance");
    expect(migration).toContain("payroll_remittances_finance");
    expect(migration).toContain("user_id = (select auth.uid()) or public.has_finance_access()");
    expect(migration).not.toContain("has_role(auth.uid(), 'admin')");
    expect(migration).not.toContain("functions.invoke");
  });
});
