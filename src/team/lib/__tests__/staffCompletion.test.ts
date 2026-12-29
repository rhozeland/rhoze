import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { missingAdminFields, missingStaffFields, staffFieldLink } from "../staffCompletion";
import { groupStubsByYear, isImportedStub, vacationBalanceCents } from "../importedStub";
import { resolveStubPeriod } from "../stubPeriod";
import { payStubPlainText, buildPayStubPdf } from "../payStubPdf";
import { previewImportedStub, previewGeneratedStub } from "../payHistoryPreview";
import { DEFAULT_PAYROLL_SETTINGS } from "../payrollSettings";

const migration = readFileSync("supabase/migrations/20261230080000_staff_completion_paystubs.sql", "utf8");
const drizzle = readFileSync("drizzle/migrations/0072_staff_completion_paystubs.sql", "utf8");

describe("staff completion", () => {
  it("flags the staff fields that are actually missing today", () => {
    expect(missingStaffFields({})).toEqual([
      "address", "phone", "date_of_birth", "emergency_contact", "payment_method", "payment_email", "sin_on_file",
    ]);
    expect(missingStaffFields({
      address: "12 Sample Street",
      phone: "416-555-0100",
      date_of_birth: "1994-04-12",
      emergency_contact_name: "Jordan Hale",
      emergency_contact_relation: "Friend",
      emergency_contact_phone: "416-555-0199",
      payment_method: "Interac e-Transfer",
      payment_email: "alex.pay@example.test",
      sin_on_file: true,
    })).toEqual([]);
  });

  it("keeps job title, start date, and work type on the admin list", () => {
    expect(missingAdminFields({})).toEqual(["job_title", "started_at", "work_type"]);
    expect(missingStaffFields({
      address: "12 Sample Street",
      phone: "416-555-0100",
      date_of_birth: "1994-04-12",
      emergency_contact_name: "Jordan Hale",
      emergency_contact_relation: "Friend",
      emergency_contact_phone: "416-555-0199",
      payment_method: "Interac e-Transfer",
      payment_email: "alex.pay@example.test",
      sin_on_file: true,
    })).not.toContain("job_title");
  });

  it("does not treat last 4 alone as a received SIN", () => {
    expect(missingStaffFields({
      address: "12 Sample Street",
      phone: "416-555-0100",
      date_of_birth: "1994-04-12",
      emergency_contact_name: "Jordan Hale",
      emergency_contact_relation: "Friend",
      emergency_contact_phone: "416-555-0199",
      payment_method: "Interac e-Transfer",
      payment_email: "alex.pay@example.test",
      sin_last4: "1234",
    })).toEqual(["sin_on_file"]);
  });

  it("links each missing field to the place it can be fixed", () => {
    expect(staffFieldLink("address").href).toContain("/settings?tab=personal");
    expect(staffFieldLink("phone").href).toContain("field=phone");
    expect(staffFieldLink("payment_method").href).toContain("field=payment-method");
    expect(staffFieldLink("payment_email").href).toContain("/time?view=stubs");
    expect(staffFieldLink("sin_on_file").href).toContain("field=sin");
    expect(staffFieldLink("address").href).not.toContain("#field-");
  });

  it("keeps membership checks in a security definer function so employees are not blocked by roles RLS", () => {
    expect(migration).toBe(drizzle);
    expect(migration).toContain("security definer");
    expect(migration).toContain("staff_is_current_member");
    expect(migration).toContain("has_role(p_user, 'employee')");
    expect(migration).toContain("team_member_ids()");
    expect(migration).not.toContain("from public.user_roles r");
    expect(migration).toContain("has_finance_access()");
    expect(migration).toContain("staff_completion_rollout");
    expect(migration).toContain("on conflict do nothing");
    expect(migration).not.toContain("sin_full");
    expect(migration).toContain("sin_on_file");
    expect(migration).toContain("drop function if exists public.profile_private(uuid)");
    expect(migration).toContain("payroll_mark_sin_received");
    expect(migration).toContain("p_sin_last4");
    expect(migration).toContain("values (uid, p_worker_type, p_province, p_td1_federal_cents, p_td1_provincial_cents, p_extra_tax_cents, null)");
    expect(migration).toContain("staff_admin_missing_fields");
    expect(migration).toContain("payment_method");
    expect(migration).toContain("date_of_birth");
    expect(migration).not.toMatch(/rz_notify\([^)]*sin/i);
  });
});

describe("imported and generated paystubs", () => {
  it("marks QuickBooks rows and groups history by year", () => {
    expect(isImportedStub(previewImportedStub)).toBe(true);
    expect(isImportedStub(previewGeneratedStub)).toBe(false);
    expect(isImportedStub({ timesheet_period_id: null, source: null })).toBe(false);
    const years = groupStubsByYear([previewGeneratedStub, previewImportedStub]);
    expect(years[0][0]).toBe("2026");
    expect(years[0][1]).toHaveLength(2);
  });

  it("renders an imported stub with reimbursements, commission, combined tax, and opening vacation", () => {
    const period = resolveStubPeriod(previewImportedStub, []);
    expect(period.label).toBe("Nov 2, 2026 to Nov 15, 2026");
    const text = payStubPlainText({
      stub: previewImportedStub,
      person: { name: "Alex Rivera", job_title: "Sample role", hourly_rate_cents: 2500 },
      period,
      employer: DEFAULT_PAYROLL_SETTINGS,
    });
    expect(text).toContain("commission $120.00");
    expect(previewImportedStub.gross_cents).toBe(84_000);
    expect(previewImportedStub.expense_cents).toBe(3_500);
    expect(previewImportedStub.fed_tax_cents).toBe(12_640);
    expect(previewImportedStub.prov_tax_cents).toBe(0);
    expect(previewImportedStub.vacation_accrued_cents).toBe(0);
    expect(previewImportedStub.timesheet_period_id).toBeNull();
    expect(vacationBalanceCents(previewImportedStub, 18_000)).toBe(18_000);
    const doc = buildPayStubPdf({
      stub: previewImportedStub,
      person: { name: "Alex Rivera", job_title: "Sample role", hourly_rate_cents: 2500 },
      period,
      employer: DEFAULT_PAYROLL_SETTINGS,
    });
    expect(doc.output("arraybuffer").byteLength).toBeGreaterThan(500);
  });
});
