import { describe, expect, it } from "vitest";
import { previewEntries, previewQualityEntries, previewQualityTimesheet, previewTimesheet } from "../timesheetPreview";
import {
  improveEntryLocal,
  qualityIssues,
  qualitySubmitProblems,
  readinessLabel,
  reviewSummary,
} from "../timesheetQuality";

describe("timesheet quality", () => {
  it("lets a complete sample sheet through", () => {
    expect(qualitySubmitProblems(previewEntries, previewTimesheet)).toEqual([]);
    expect(readinessLabel(qualityIssues(previewEntries, previewTimesheet)).state).toBe("ready");
  });

  it("blocks real gaps and still lists friendly notes", () => {
    const issues = qualityIssues(previewQualityEntries, previewQualityTimesheet);
    expect(issues.some((issue) => issue.code === "short" || issue.code === "vague")).toBe(false);
    expect(issues.find((issue) => issue.code === "unlinked")?.blocks).toBe(false);
    expect(issues.find((issue) => issue.code === "duplicate")?.blocks).toBe(false);
    expect(issues.some((issue) => issue.blocks && issue.code === "overlap")).toBe(true);
    expect(issues.some((issue) => issue.blocks && issue.code === "hours_mismatch")).toBe(true);
    expect(issues.find((issue) => issue.code === "wrap")?.blocks).toBe(false);
    expect(issues.some((issue) => !issue.blocks && issue.code === "hours_vs_work")).toBe(true);
    expect(qualitySubmitProblems(previewQualityEntries, previewQualityTimesheet).length).toBeGreaterThan(0);
    expect(readinessLabel(issues).state).toBe("blocked");
  });


  it("does not require project links, outcomes, distinct wording, or a wrap-up", () => {
    const entries = [
      { id: "optional-1", deliverable: "Worked on app adjustments and documentation.", day: "2026-12-16", hours: 1, work_type: "standard" },
      { id: "optional-2", deliverable: "Worked on app adjustments and documentation.", day: "2026-12-16", hours: 1, work_type: "standard" },
    ];
    const issues = qualityIssues(entries, {});
    expect(issues.some((issue) => issue.code === "missing_outcome")).toBe(true);
    expect(issues.some((issue) => issue.code === "unlinked")).toBe(true);
    expect(issues.some((issue) => issue.code === "duplicate")).toBe(true);
    expect(issues.some((issue) => issue.code === "wrap")).toBe(true);
    expect(issues.some((issue) => issue.blocks)).toBe(false);
    expect(qualitySubmitProblems(entries, {})).toEqual([]);
    expect(readinessLabel(issues).state).toBe("notes");
  });

  it("tidies only the words the person wrote", () => {
    expect(improveEntryLocal("  exported the review cut ")).toBe("Exported the review cut.");
    expect(improveEntryLocal("")).toBe("");
    expect(improveEntryLocal("misc")).toBe("Misc.");
  });

  it("writes a supportive review summary from work and recent hours", () => {
    const summary = reviewSummary({
      name: "Alex Rivera",
      wrap: previewTimesheet,
      entries: previewEntries,
      issues: [],
      history: [{ hours: 4, blocks: 2 }],
    });
    expect(summary.headline).toContain("Alex Rivera");
    expect(summary.unusual[0]).toMatch(/longer than their recent sheets/);
    expect(summary.unusual[0]).not.toMatch(/suspicious|watch|monitor/i);
  });

  it("falls back to the logged lines when the wrap-up is empty", () => {
    const summary = reviewSummary({
      name: "Alex Rivera",
      wrap: previewQualityTimesheet,
      entries: previewQualityEntries,
      issues: [],
    });
    expect(summary.done).toMatch(/^Logged:/);
    expect(summary.done).toContain(";");
  });
});
