// Timesheet standard helpers. Each work block needs a title, a date and hours.
// Everything else (project, proof, wrap-up and so on) stays optional.
// Payroll math stays in the existing Time & Pay totals.

export const SPECIALIST_RATE_CENTS = 3000;

/**
 * Version sent when a sheet is submitted. The database guard makes the wrap-up
 * and a project on every block mandatory for version 1 and up; both are now
 * optional, so submits go in as 0. The screen still checks title, date and hours.
 */
export const SUBMIT_STANDARD_VERSION = 0;

export const INTERNAL_AREAS = [
  { value: "operations", label: "Operations" },
  { value: "marketing", label: "Marketing" },
  { value: "development", label: "Development" },
  { value: "sales", label: "Sales" },
  { value: "hr", label: "HR" },
  { value: "admin", label: "Admin" },
  { value: "huddle", label: "Huddle / team" },
] as const;

export type InternalArea = (typeof INTERNAL_AREAS)[number]["value"];
export type EntryKind = "routine" | "deliverable";

export type TimesheetEntryLike = {
  id?: string;
  deliverable?: string | null;
  work_type?: string | null;
  hours?: number | string | null;
  expense_cents?: number | null;
  rate_amount_cents?: number | null;
  start_time?: string | null;
  end_time?: string | null;
  day?: string | null;
  project_id?: string | null;
  release_id?: string | null;
  internal_area?: string | null;
  huddle_objective_id?: string | null;
  task_id?: string | null;
  proof_url?: string | null;
  drive_url?: string | null;
  entry_kind?: string | null;
  notes?: string | null;
};

export type TimesheetWrapUp = {
  work_summary?: string | null;
  huddle_progress?: string | null;
  kpi_progress?: string | null;
  blockers?: string | null;
  next_period_goals?: string | null;
};

export type TimesheetFlag = {
  code: "vague" | "missing_proof" | "overlap" | "odd_hours" | "unlinked" | "short";
  entryId?: string;
  message: string;
};

const VAGUE = /^(work|worked|working|stuff|misc|miscellaneous|admin|task|tasks|update|updates|meeting|meetings|email|emails| various|various|progress|continued|continue)\.?$/i;

export function hoursBetweenDT(start: string, end: string): number {
  if (!start || !end) return 0;
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return 0;
  return Math.round(((e - s) / 3600000) * 100) / 100;
}

export function toLocalDT(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function entryHours(entry: TimesheetEntryLike): number {
  return Number(entry.hours) || 0;
}

export function hasHome(entry: TimesheetEntryLike): boolean {
  return Boolean(entry.project_id || entry.release_id || (entry.internal_area || "").trim());
}

export function hasProof(entry: TimesheetEntryLike, fileCount = 0): boolean {
  return Boolean((entry.proof_url || "").trim() || (entry.drive_url || "").trim() || fileCount > 0);
}

export function isWorked(entry: TimesheetEntryLike): boolean {
  return entryHours(entry) > 0 || (entry.expense_cents || 0) > 0;
}

export function sentenceOk(text: string | null | undefined): boolean {
  const value = (text || "").trim();
  if (value.length < 12) return false;
  if (VAGUE.test(value)) return false;
  return /\s/.test(value);
}

/** Wage for one block. A project block is a flat fee, so hours are not multiplied. */
export function entryWageCents(entry: TimesheetEntryLike): number {
  const hours = entryHours(entry);
  const rate = entry.rate_amount_cents || 0;
  if (entry.work_type === "specialist") return Math.round(hours * SPECIALIST_RATE_CENTS);
  if (entry.work_type === "project") return Math.round(rate);
  if (entry.work_type === "reimbursement") return 0;
  return Math.round(hours * rate);
}

/** Same payroll totals Time & Pay already uses, so old approved sheets still add up. */
export function payrollTotals(entries: TimesheetEntryLike[]) {
  const t = {
    project: 0, specialist: 0, standard: 0,
    standardPay: 0, specialistPay: 0, projectPay: 0,
    expenses: 0, payroll: 0, hours: 0,
  };
  entries.forEach((e) => {
    const h = entryHours(e);
    const wage = entryWageCents(e);
    t.hours += h;
    if (e.work_type === "specialist") { t.specialist += h; t.specialistPay += wage; }
    else if (e.work_type === "project") { t.project += h; t.projectPay += wage; }
    else if (e.work_type === "reimbursement") { /* expense-only */ }
    else { t.standard += h; t.standardPay += wage; }
    t.expenses += e.expense_cents || 0;
  });
  t.payroll = Math.round(t.standardPay + t.specialistPay + t.projectPay) + t.expenses;
  return t;
}

function rangesOverlap(a: TimesheetEntryLike, b: TimesheetEntryLike): boolean {
  if (!a.start_time || !a.end_time || !b.start_time || !b.end_time) return false;
  const as = new Date(a.start_time).getTime();
  const ae = new Date(a.end_time).getTime();
  const bs = new Date(b.start_time).getTime();
  const be = new Date(b.end_time).getTime();
  if ([as, ae, bs, be].some((n) => Number.isNaN(n))) return false;
  return as < be && bs < ae;
}

/** Soft flags for the person and the reviewer. These never block a routine admin block. */
export function flagTimesheet(
  entries: TimesheetEntryLike[],
  filesByEntry: Record<string, number> = {},
): TimesheetFlag[] {
  const flags: TimesheetFlag[] = [];
  const worked = entries.filter(isWorked);

  worked.forEach((entry) => {
    const id = entry.id;
    if (!sentenceOk(entry.deliverable)) {
      flags.push({
        code: sentenceOk(entry.deliverable) ? "vague" : ((entry.deliverable || "").trim().length < 12 ? "short" : "vague"),
        entryId: id,
        message: "Say what you finished in a short sentence, not just a label.",
      });
    }
    if (!hasHome(entry)) {
      flags.push({
        code: "unlinked",
        entryId: id,
        message: "Tie this block to a project or an internal area.",
      });
    }
    const kind = entry.entry_kind === "deliverable" ? "deliverable" : "routine";
    if (kind === "deliverable" && !hasProof(entry, filesByEntry[id || ""] || 0)) {
      flags.push({
        code: "missing_proof",
        entryId: id,
        message: "This looks like a deliverable. A link, Drive file, or upload helps the reviewer.",
      });
    }
    const hours = entryHours(entry);
    if (hours > 12) {
      flags.push({
        code: "odd_hours",
        entryId: id,
        message: `${hours.toFixed(2)} hours in one block is unusual. Split it if that matches the day.`,
      });
    }
  });

  for (let i = 0; i < worked.length; i++) {
    for (let j = i + 1; j < worked.length; j++) {
      if (rangesOverlap(worked[i], worked[j])) {
        flags.push({
          code: "overlap",
          entryId: worked[j].id,
          message: "Two blocks overlap. Check the start and end times.",
        });
      }
    }
  }

  const dayHours = new Map<string, number>();
  worked.forEach((entry) => {
    const day = entry.day || (entry.start_time ? entry.start_time.slice(0, 10) : "");
    if (!day) return;
    dayHours.set(day, (dayHours.get(day) || 0) + entryHours(entry));
  });
  dayHours.forEach((hours, day) => {
    if (hours > 14) {
      flags.push({
        code: "odd_hours",
        message: `${day} adds up to ${hours.toFixed(2)} hours. Worth a second look.`,
      });
    }
  });

  return flags;
}

export function wrapUpReady(wrap: TimesheetWrapUp, needsHuddle = true): boolean {
  return (
    (wrap.work_summary || "").trim().length >= 12 &&
    (!needsHuddle || (wrap.huddle_progress || "").trim().length >= 8) &&
    (wrap.kpi_progress || "").trim().length >= 8 &&
    (wrap.next_period_goals || "").trim().length >= 8
  );
}

export type RequiredField = "title" | "date" | "hours";

/** What a block still needs before it can be submitted. Untouched blank blocks need nothing. */
export function requiredGaps(entry: TimesheetEntryLike): RequiredField[] {
  const titled = Boolean((entry.deliverable || "").trim());
  const worked = isWorked(entry);
  if (!titled && !worked) return [];
  const gaps: RequiredField[] = [];
  if (!titled) gaps.push("title");
  if (!entry.day && !entry.start_time) gaps.push("date");
  // A reimbursement is an expense, so it has no hours. Every other block needs them.
  if (entryHours(entry) <= 0 && entry.work_type !== "reimbursement" && !(entry.expense_cents || 0)) gaps.push("hours");
  return gaps;
}

export function requiredMessage(index: number, gap: RequiredField): string {
  return `Block ${index + 1} needs ${gap === "hours" ? "its hours" : `a ${gap}`}.`;
}

/** Turns one date and two clock times into local start/end values. An earlier end time means the next day. */
export function blockTimes(date: string, from: string, to: string): { start: string; end: string } {
  let endDate = date;
  if (from && to && to < from) {
    const next = new Date(`${date}T12:00:00`);
    next.setDate(next.getDate() + 1);
    endDate = toLocalDT(next.toISOString()).slice(0, 10);
  }
  return { start: from ? `${date}T${from}` : "", end: to ? `${endDate}T${to}` : "" };
}

/** Hard checks for a newly submitted sheet. Approved history is not re-judged. */
export function submitBlockers(
  entries: TimesheetEntryLike[],
  _wrap: TimesheetWrapUp,
  alreadyApproved = false,
  _needsHuddle = true,
): string[] {
  if (alreadyApproved) return [];
  const problems: string[] = [];
  if (!entries.some(isWorked)) problems.push("Add at least one work block before submitting.");
  entries.forEach((entry, index) => {
    requiredGaps(entry).forEach((gap) => problems.push(requiredMessage(index, gap)));
  });
  return problems;
}

export function periodIsClosed(period: { is_open?: boolean | null; end_date?: string | null } | null | undefined, today = new Date().toISOString().slice(0, 10)): boolean {
  if (!period) return false;
  if (period.is_open === false) return true;
  return false;
}

export function periodLooksPast(period: { end_date?: string | null } | null | undefined, today = new Date().toISOString().slice(0, 10)): boolean {
  return Boolean(period?.end_date && period.end_date < today);
}

/** A new block belongs on the open pay period, even when today is already the next day. */
export function dayInsidePeriod(today: string, start?: string | null, end?: string | null): string {
  if (start && today < start) return start;
  if (end && today > end) return end;
  return today;
}

/** Keep the digits a person is still typing. Empty stays empty until they leave the field. */
export function typedDecimal(raw: string): string | null {
  if (raw === "" || /^\d*\.?\d*$/.test(raw)) return raw;
  return null;
}

export function nextBiweeklyAfter(endDate: string) {
  const start = new Date(`${endDate}T00:00:00`);
  start.setDate(start.getDate() + 1);
  const end = new Date(start);
  end.setDate(start.getDate() + 13);
  const pay = new Date(end);
  pay.setDate(end.getDate() + 3);
  const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const fmt = (d: Date) => d.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
  return {
    label: `${fmt(start)} – ${fmt(end)}, ${end.getFullYear()}`,
    start_date: iso(start),
    end_date: iso(end),
    pay_date: iso(pay),
    is_open: true,
  };
}

export function localAssistDraft(input: {
  tasks: { title: string; done?: boolean }[];
  objectives: { title: string }[];
  deliverables: { title: string }[];
  entries: TimesheetEntryLike[];
}): { entries: string[]; wrap: TimesheetWrapUp; flags: TimesheetFlag[] } {
  const openTasks = input.tasks.filter((t) => !t.done).slice(0, 4);
  const doneTasks = input.tasks.filter((t) => t.done).slice(0, 4);
  const entries = [
    ...doneTasks.map((t) => `Finished: ${t.title}.`),
    ...input.deliverables.slice(0, 3).map((d) => `Delivered ${d.title}.`),
    ...openTasks.map((t) => `Moved ${t.title} forward.`),
  ];
  const wrap: TimesheetWrapUp = {
    work_summary: doneTasks.length
      ? `This period I finished ${doneTasks.map((t) => t.title).join("; ")}.`
      : "This period I logged the work blocks above.",
    huddle_progress: input.objectives.length
      ? `Huddle goals: ${input.objectives.slice(0, 3).map((o) => o.title).join("; ")}.`
      : "Huddle goals: noted progress on the current board.",
    kpi_progress: "KPI 1: shipped planned work. KPI 2: kept blockers visible. KPI 3: hours match the board.",
    blockers: "None that stopped the period.",
    next_period_goals: openTasks.length
      ? `Next: ${openTasks.map((t) => t.title).join("; ")}.`
      : "Next: pick up the next huddle tasks.",
  };
  return { entries, wrap, flags: flagTimesheet(input.entries) };
}
