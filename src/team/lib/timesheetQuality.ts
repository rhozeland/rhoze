// Quality checks for timesheets. Think of this as a careful reader sitting
// beside the person: it points at weak lines, never invents work, and only
// blocks submit when a real gap would make payroll or review unreliable.
import {
  entryHours,
  flagTimesheet,
  hasHome,
  hasProof,
  hoursBetweenDT,
  isWorked,
  requiredGaps,
  requiredMessage,
  submitBlockers,
  wrapUpReady,
  type TimesheetEntryLike,
  type TimesheetFlag,
  type TimesheetWrapUp,
} from "./timesheetStandard";

export type QualityIssue = {
  id: string;
  code:
    | TimesheetFlag["code"]
    | "missing_outcome"
    | "missing_title"
    | "missing_date"
    | "missing_hours"
    | "no_goal"
    | "duplicate"
    | "hours_mismatch"
    | "hours_vs_work"
    | "wrap";
  entryId?: string;
  target: string;
  message: string;
  blocks: boolean;
};

const OUTCOME = /\b(finished|completed|delivered|exported|shipped|locked|updated|wrote|fixed|sent|filed|cut|edited|reviewed|published|approved|paid|drafted|recorded|uploaded|posted|built|designed|tested)\b/i;
const LIGHT_WORK = /\b(email|emails|slack|standup|stand-up|check-in|checked in|quick call)\b/i;

function normalize(text: string | null | undefined) {
  return (text || "").trim().toLowerCase().replace(/\s+/g, " ");
}

function wordCount(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** Tidy only the words the person already wrote. Never add hours, results, or names. */
export function improveEntryLocal(text: string | null | undefined): string {
  const value = (text || "").trim().replace(/\s+/g, " ");
  if (!value) return "";
  const capped = value.charAt(0).toUpperCase() + value.slice(1);
  return /[.!?]$/.test(capped) ? capped : `${capped}.`;
}

export function qualityIssues(
  entries: TimesheetEntryLike[],
  wrap: TimesheetWrapUp,
  filesByEntry: Record<string, number> = {},
  needsHuddle = true,
): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const worked = entries.filter(isWorked);

  entries.forEach((entry, index) => {
    const id = entry.id || `block-${index + 1}`;
    requiredGaps(entry).forEach((gap) => {
      issues.push({
        id: `${id}-${gap}`,
        code: `missing_${gap}`,
        entryId: entry.id,
        target: `entry-${id}`,
        message: requiredMessage(index, gap),
        blocks: true,
      });
    });
  });

  worked.forEach((entry, index) => {
    const id = entry.id || `block-${index + 1}`;
    const text = (entry.deliverable || "").trim();
    const target = `entry-${id}`;
    if (text && !OUTCOME.test(text)) {
      issues.push({
        id: `${id}-outcome`,
        code: "missing_outcome",
        entryId: entry.id,
        target,
        message: "Add the outcome: what was finished, sent, or decided.",
        blocks: false,
      });
    }
    if (!hasHome(entry)) {
      issues.push({
        id: `${id}-home`,
        code: "unlinked",
        entryId: entry.id,
        target,
        message: "Link this block to a project or internal area if it helps the reviewer.",
        blocks: false,
      });
    } else if (!entry.huddle_objective_id && !entry.task_id) {
      issues.push({
        id: `${id}-goal`,
        code: "no_goal",
        entryId: entry.id,
        target,
        message: "If this work belongs to a huddle goal or task, link it so the reviewer can follow it.",
        blocks: false,
      });
    }
    if (entry.entry_kind === "deliverable" && !hasProof(entry, filesByEntry[entry.id || ""] || 0)) {
      issues.push({
        id: `${id}-proof`,
        code: "missing_proof",
        entryId: entry.id,
        target,
        message: "This looks like a deliverable. A link, Drive file, or upload helps the reviewer.",
        blocks: false,
      });
    }
    const hours = entryHours(entry);
    if (hours > 16) {
      issues.push({
        id: `${id}-hours-block`,
        code: "odd_hours",
        entryId: entry.id,
        target,
        message: `${hours.toFixed(2)} hours in one block is too long to submit as-is. Split it if that matches the day.`,
        blocks: true,
      });
    } else if (hours > 12) {
      issues.push({
        id: `${id}-hours-odd`,
        code: "odd_hours",
        entryId: entry.id,
        target,
        message: `${hours.toFixed(2)} hours in one block is unusual. Split it if that matches the day.`,
        blocks: false,
      });
    }
    if (entry.start_time && entry.end_time) {
      const spanned = hoursBetweenDT(entry.start_time, entry.end_time);
      if (spanned > 0 && Math.abs(spanned - hours) > 0.26) {
        issues.push({
          id: `${id}-span`,
          code: "hours_mismatch",
          entryId: entry.id,
          target,
          message: `Hours (${hours.toFixed(2)}) do not match the start and end times (${spanned.toFixed(2)}).`,
          blocks: true,
        });
      }
    }
    if (hours >= 4 && LIGHT_WORK.test(text) && wordCount(text) < 10) {
      issues.push({
        id: `${id}-light`,
        code: "hours_vs_work",
        entryId: entry.id,
        target,
        message: "The hours look long for the work described. Add what filled the time, or correct the hours.",
        blocks: false,
      });
    }
  });

  const seen = new Map<string, string>();
  worked.forEach((entry) => {
    const key = normalize(entry.deliverable);
    if (!key) return;
    const first = seen.get(key);
    if (first) {
      issues.push({
        id: `${entry.id}-dup`,
        code: "duplicate",
        entryId: entry.id,
        target: `entry-${entry.id}`,
        message: "These blocks use the same wording. Check that each one was separate work.",
        blocks: false,
      });
    } else {
      seen.set(key, entry.id || key);
    }
  });

  const seenSheet = new Set<string>();
  flagTimesheet(entries, filesByEntry)
    .filter((flag) => flag.code === "overlap" || (flag.code === "odd_hours" && !flag.entryId))
    .forEach((flag, index) => {
      const key = `${flag.code}:${flag.message}`;
      if (seenSheet.has(key)) return;
      seenSheet.add(key);
      issues.push({
        id: `sheet-${flag.code}-${index}`,
        code: flag.code,
        entryId: flag.entryId,
        target: flag.entryId ? `entry-${flag.entryId}` : "timesheet-ready",
        message: flag.message,
        blocks: flag.code === "overlap",
      });
    });

  if (!wrapUpReady(wrap, needsHuddle)) {
    issues.push({
      id: "wrap",
      code: "wrap",
      target: "timesheet-wrap",
      message: needsHuddle
        ? "Add highlights, huddle progress, KPIs, or next goals if you have context to share."
        : "Add highlights, KPIs, or next goals if you have context to share.",
      blocks: false,
    });
  }

  if (worked.length === 0) {
    issues.push({
      id: "empty",
      code: "short",
      target: "timesheet-ready",
      message: "Add at least one work block before submitting.",
      blocks: true,
    });
  }

  return issues;
}

export function readinessLabel(issues: QualityIssue[]) {
  const blockers = issues.filter((issue) => issue.blocks);
  if (blockers.length) return { state: "blocked" as const, title: "Not ready to submit", detail: `${blockers.length} ${blockers.length === 1 ? "gap" : "gaps"} to fix` };
  if (issues.length) return { state: "notes" as const, title: "Ready, with notes", detail: `${issues.length} optional ${issues.length === 1 ? "note" : "notes"}` };
  return { state: "ready" as const, title: "Ready to submit", detail: "The period looks complete." };
}

export function blockingIssues(issues: QualityIssue[]) {
  return issues.filter((issue) => issue.blocks);
}

/** Keep the older submit helper in sync with the new quality list. */
export function qualitySubmitProblems(
  entries: TimesheetEntryLike[],
  wrap: TimesheetWrapUp,
  filesByEntry: Record<string, number> = {},
  alreadyApproved = false,
) {
  if (alreadyApproved) return [];
  const fromQuality = blockingIssues(qualityIssues(entries, wrap, filesByEntry)).map((issue) => issue.message);
  const fromLegacy = submitBlockers(entries, wrap, false);
  return Array.from(new Set([...fromLegacy, ...fromQuality]));
}

export type HistorySheet = { hours: number; blocks: number };

export function reviewSummary(opts: {
  name: string;
  wrap: TimesheetWrapUp;
  entries: TimesheetEntryLike[];
  issues: QualityIssue[];
  history?: HistorySheet[];
}) {
  const worked = opts.entries.filter(isWorked);
  const hours = worked.reduce((sum, entry) => sum + entryHours(entry), 0);
  const done = worked.map((entry) => (entry.deliverable || "").trim()).filter(Boolean).slice(0, 4);
  const unusual: string[] = [];
  const history = opts.history ?? [];
  if (history.length) {
    const avgHours = history.reduce((sum, row) => sum + row.hours, 0) / history.length;
    const avgBlocks = history.reduce((sum, row) => sum + row.blocks, 0) / history.length;
    if (avgHours > 0 && hours > avgHours * 1.8) unusual.push("This period is longer than their recent sheets. Worth a glance, not a conclusion.");
    if (avgHours > 0 && hours < avgHours * 0.4) unusual.push("This period is shorter than their recent sheets. Check whether work is still in draft.");
    if (avgBlocks > 0 && worked.length > avgBlocks * 2) unusual.push("There are more blocks than usual. Look for repeats.");
  }
  return {
    headline: `${opts.name} logged ${hours.toFixed(2)} hours across ${worked.length} ${worked.length === 1 ? "block" : "blocks"}.`,
    done: opts.wrap.work_summary || (done.length ? `Logged: ${done.join("; ")}` : "No wrap-up yet."),
    flags: opts.issues.map((issue) => issue.message),
    unusual,
  };
}
