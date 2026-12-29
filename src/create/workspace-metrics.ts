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
  files?: { is_folder?: boolean | null }[];
  invoices?: { status: string; amount_cents: number }[];
  calls?: { slot_start: string }[];
  updates?: { body: string | null; created_at: string }[];
  now?: Date;
};

const donePhase = (status: string) => status === "done" || status === "approved";

export function daysUntil(due: string, now = new Date()) {
  const day = new Date(due + (due.length === 10 ? "T12:00:00" : ""));
  if (Number.isNaN(day.getTime())) return null;
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  day.setHours(0, 0, 0, 0);
  return Math.round((day.getTime() - start.getTime()) / 86400000);
}

/** Build only the cards that have real source rows. */
export function projectMetrics(input: MetricInput): MetricCard[] {
  const now = input.now || new Date();
  const cards: MetricCard[] = [];
  const phases = input.phases || [];
  if (phases.length) {
    const done = phases.filter((phase) => donePhase(phase.status)).length;
    cards.push({
      id: "progress",
      label: "Progress",
      value: `${done} of ${phases.length}`,
      detail: "Phases done",
      ring: Math.round((done / phases.length) * 100),
    });
    const next = phases
      .filter((phase) => phase.due_on && !donePhase(phase.status))
      .map((phase) => phase.due_on as string)
      .sort()[0];
    if (next) {
      const days = daysUntil(next, now);
      if (days !== null) {
        cards.push({
          id: "deadline",
          label: "Next deadline",
          value: days < 0 ? `${Math.abs(days)} days past` : days === 0 ? "Today" : `${days} days`,
          detail: next,
        });
      }
    }
  }
  const deliverables = input.deliverables || [];
  if (deliverables.length) {
    const done = deliverables.filter((row) => row.status === "approved").length;
    cards.push({ id: "deliverables", label: "Deliverables", value: `${done} of ${deliverables.length}`, detail: "Approved" });
    const revisions = deliverables.filter((row) => row.status === "changes_requested").length;
    if (revisions) cards.push({ id: "revisions", label: "Revisions open", value: String(revisions) });
  }
  const files = (input.files || []).filter((file) => !file.is_folder);
  if (files.length) cards.push({ id: "files", label: "Files shared", value: String(files.length) });
  const calls = (input.calls || []).filter((call) => new Date(call.slot_start).getTime() >= now.getTime() - 3600000);
  if (calls.length) {
    const next = [...calls].sort((a, b) => a.slot_start.localeCompare(b.slot_start))[0];
    cards.push({
      id: "calls",
      label: "Upcoming call",
      value: new Date(next.slot_start).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }),
    });
  }
  const invoices = (input.invoices || []).filter((row) => row.amount_cents > 0);
  if (invoices.length) {
    const due = invoices.find((row) => row.status !== "paid");
    cards.push({
      id: "payment",
      label: "Payment",
      value: due ? "Due" : "Paid",
    });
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
