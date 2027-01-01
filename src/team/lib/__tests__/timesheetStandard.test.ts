import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  dayInsidePeriod,
  flagTimesheet,
  nextBiweeklyAfter,
  typedDecimal,
  entryWageCents,
  payrollTotals,
  sentenceOk,
  blockTimes,
  submitBlockers,
  wrapUpReady,
} from "../timesheetStandard";
import { previewEntries, previewTimesheet } from "../timesheetPreview";

const migration = readFileSync("supabase/migrations/20261230010000_timesheet_standard.sql", "utf8");
const drizzle = readFileSync("drizzle/migrations/0065_timesheet_standard.sql", "utf8");

describe("timesheet standard", () => {
  it("keeps the existing payroll totals for mixed rows", () => {
    const totals = payrollTotals([
      { work_type: "standard", hours: 2, rate_amount_cents: 2500, expense_cents: 0 },
      { work_type: "specialist", hours: 1, rate_amount_cents: 3000, expense_cents: 150 },
      { work_type: "project", hours: 3, rate_amount_cents: 4000, expense_cents: 0 },
      { work_type: "reimbursement", hours: 0, rate_amount_cents: 0, expense_cents: 800 },
    ]);
    expect(totals.standard).toBe(2);
    expect(totals.specialist).toBe(1);
    expect(totals.projectPay).toBe(4000);
    expect(totals.payroll).toBe(5000 + 3000 + 4000 + 150 + 800);
    // A flat-fee block stores the fee in rate_amount_cents. Hours times that fee would underpay or show zero.
    expect(entryWageCents({ work_type: "project", hours: 0, rate_amount_cents: 4000 })).toBe(4000);
    expect(entryWageCents({ work_type: "project", hours: 3, rate_amount_cents: 4000 })).toBe(4000);
  });

  it("needs only a title, date and hours on each block", () => {
    expect(sentenceOk("Worked")).toBe(false);
    expect(sentenceOk("Exported the review cut.")).toBe(true);
    // One word is a fine title; no task, times, project or wrap-up.
    expect(submitBlockers([{ deliverable: "Editing", day: "2026-12-16", hours: 1 }], {})).toEqual([]);
    expect(submitBlockers([{ deliverable: "", day: "2026-12-16", hours: 1 }], {})).toEqual(["Block 1 needs a title."]);
    expect(submitBlockers([{ deliverable: "Editing", hours: 1 }], {})).toEqual(["Block 1 needs a date."]);
    expect(submitBlockers([
      { deliverable: "Editing", day: "2026-12-16", hours: 1 },
      { deliverable: "Emails", day: "2026-12-17", hours: 0 },
    ], {})).toEqual(["Block 2 needs its hours."]);
    // A flat fee still needs hours; an expense on its own does not.
    expect(submitBlockers([{ deliverable: "Title card", day: "2026-12-16", work_type: "project", hours: 0 }], {}))
      .toContain("Block 1 needs its hours.");
    expect(submitBlockers([{ deliverable: "Vendor receipt", day: "2026-12-16", work_type: "reimbursement", hours: 0, expense_cents: 900 }], {})).toEqual([]);
    expect(submitBlockers(previewEntries, previewTimesheet)).toEqual([]);
    expect(wrapUpReady(previewTimesheet)).toBe(true);
  });

  it("treats an earlier end time as the next day", () => {
    expect(blockTimes("2026-12-31", "22:00", "01:00")).toEqual({ start: "2026-12-31T22:00", end: "2027-01-01T01:00" });
    expect(blockTimes("2026-12-16", "09:00", "11:30")).toEqual({ start: "2026-12-16T09:00", end: "2026-12-16T11:30" });
  });

  it("does not re-judge an already approved sheet", () => {
    expect(submitBlockers([{ deliverable: "x", hours: 1 }], {}, true)).toEqual([]);
  });

  it("flags vague lines, missing deliverable proof, and overlapping hours", () => {
    const flags = flagTimesheet([
      {
        id: "a",
        deliverable: "misc",
        hours: 2,
        entry_kind: "deliverable",
        start_time: "2026-12-16T14:00:00.000Z",
        end_time: "2026-12-16T16:00:00.000Z",
      },
      {
        id: "b",
        deliverable: "Exported the captioned review file.",
        hours: 2,
        release_id: "preview-project-harbor",
        entry_kind: "routine",
        start_time: "2026-12-16T15:00:00.000Z",
        end_time: "2026-12-16T17:00:00.000Z",
      },
    ]);
    expect(flags.some((f) => f.code === "vague" || f.code === "short")).toBe(true);
    expect(flags.some((f) => f.code === "missing_proof")).toBe(true);
    expect(flags.some((f) => f.code === "overlap")).toBe(true);
  });

  it("puts a new block on the period when today is already past the end", () => {
    expect(dayInsidePeriod("2026-12-30", "2026-12-16", "2026-12-29")).toBe("2026-12-29");
    expect(dayInsidePeriod("2026-12-20", "2026-12-16", "2026-12-29")).toBe("2026-12-20");
    expect(dayInsidePeriod("2026-12-15", "2026-12-16", "2026-12-29")).toBe("2026-12-16");
  });

  it("lets hours stay blank while someone is retyping them", () => {
    expect(typedDecimal("")).toBe("");
    expect(typedDecimal("3.")).toBe("3.");
    expect(typedDecimal("06")).toBe("06");
    expect(typedDecimal("3.5")).toBe("3.5");
    expect(typedDecimal("3a")).toBeNull();
  });

  it("builds the next biweekly window without deleting the last one", () => {
    expect(nextBiweeklyAfter("2026-12-27")).toMatchObject({
      start_date: "2026-12-28",
      end_date: "2027-01-10",
      pay_date: "2027-01-13",
      is_open: true,
    });
  });

  it("ships matching additive SQL that never sends mail on deploy", () => {
    expect(migration).toBe(drizzle);
    expect(migration).toContain("timesheet-proofs");
    expect(migration).toContain("timesheet_close_periods");
    expect(migration).toContain("timesheet_remind_due");
    expect(migration).toContain("standard_version");
    expect(migration).toContain("Does not send notifications");
    expect(migration).not.toContain("functions.invoke");
    expect(migration).not.toMatch(/rz_send_huddle_recap/);
  });
});
