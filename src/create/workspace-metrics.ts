// Overview numbers come only from rows the project already has.
// A missing list hides that metric. Nothing here invents a count.

export type MetricCard = {
  id: string;
  label: string;
  value: string;
  detail?: string;
  ring?: number;
};

export type MetricInput = {
  phases?: { status: string; due_on: string | null }[];
  deliverables?: { status: string }[];
  versions?: { version: number }[];
  files?: { is_folder?: boolean | null }[];
  invoices?: { status: string; amount_cents: number }[];
  calls?: { slot_start: string }[];
  updates?: { body: string | null; created_at: string }[];
  paid?: boolean;
  now?: Date;
};

const donePhase = (status: string) => status === "done" || status === "approved";

/** Dates read as Feb 12, 2027, so a stored day never looks like a code. */
export function formatDay(due: string | null | undefined) {
  if (!due) return "";
  const day = new Date(due + (due.length === 10 ? "T12:00:00" : ""));
  if (Number.isNaN(day.getTime())) return due;
  return day.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function daysUntil(due: string, now = new Date()) {
  const day = new Date(due + (due.length === 10 ? "T12:00:00" : ""));
  if (Number.isNaN(day.getTime())) return null;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  day.setHours(0, 0, 0, 0);
  return Math.round((day.getTime() - start.getTime()) / 86400000);
}

/** One progress source: the project phases. Before payment the plan is still planned. */
export function phaseProgress(phases: { status: string }[] | undefined, paid = true) {
  const list = phases || [];
  if (!list.length) return null;
  const done = paid ? list.filter((phase) => donePhase(phase.status)).length : 0;
  return { done, total: list.length, ring: Math.round((done / list.length) * 100), label: `${done} of ${list.length}` };
}

export function nextOpenPhase<T extends { status: string; due_on: string | null; title?: string }>(
  phases: T[] | undefined,
  paid = true,
): T | null {
  const list = phases || [];
  if (!paid) return list.find((phase) => phase.due_on) || list[0] || null;
  return list.find((phase) => !donePhase(phase.status)) || null;
}

/** Build only the cards that have real source rows. The deadline lives on the stage timeline. */
export function projectMetrics(input: MetricInput): MetricCard[] {
  const now = input.now || new Date();
  const cards: MetricCard[] = [];
  const deliverables = input.deliverables || [];
  if (deliverables.length) {
    const done = deliverables.filter((row) => row.status === "approved").length;
    cards.push({ id: "deliverables", label: "Deliverables", value: `${done} of ${deliverables.length}`, detail: "Approved" });
  }
  const versions = input.versions || [];
  if (versions.length) {
    // A second cut is one revision used. Version 1 is the first delivery, not a revision.
    const used = versions.reduce((sum, row) => sum + Math.max(0, (row.version || 1) - 1), 0);
    if (used) cards.push({ id: "revisions", label: "Revisions used", value: String(used) });
  } else {
    const open = deliverables.filter((row) => row.status === "changes_requested").length;
    if (open) cards.push({ id: "revisions", label: "Revisions open", value: String(open) });
  }
  const files = (input.files || []).filter((file) => !file.is_folder);
  if (files.length) cards.push({ id: "files", label: "Files shared", value: String(files.length) });
  const calls = [...(input.calls || [])].sort((a, b) => a.slot_start.localeCompare(b.slot_start));
  if (calls.length) {
    // Prefer the next future call. If every booked call is already underway, still show the latest one.
    const next = calls.find((call) => new Date(call.slot_start).getTime() >= now.getTime() - 3600000) || calls[calls.length - 1];
    cards.push({
      id: "calls",
      label: "Upcoming call",
      // Calls are booked in Toronto, so the overview uses the same clock as the Calls tab.
      value: new Date(next.slot_start).toLocaleString("en-US", { timeZone: "America/Toronto", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    });
  }
  const invoices = (input.invoices || []).filter((row) => row.amount_cents > 0);
  if (invoices.length) {
    const due = invoices.find((row) => row.status !== "paid");
    cards.push({ id: "payment", label: "Payment", value: due ? "Due" : "Paid" });
  }
  return cards;
}

export function nextDeadlineLabel(phases: { status: string; due_on: string | null }[] | undefined, now = new Date()) {
  const next = (phases || [])
    .filter((phase) => phase.due_on && !donePhase(phase.status))
    .map((phase) => phase.due_on as string)
    .sort()[0];
  if (!next) return "";
  const days = daysUntil(next, now);
  if (days === null) return "";
  if (days < 0) return "Deadline passed";
  if (days === 0) return "Due today";
  return `${days} days left`;
}
