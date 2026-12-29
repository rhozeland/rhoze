// Shared rules for the priority matrix: who a card belongs to, which quadrant it sits in, and how dates read.

export type QuadKey = "do" | "schedule" | "delegate" | "backlog";

export type MatrixTask = {
  id: string;
  owner_id: string;
  title: string;
  urgent: boolean;
  important: boolean;
  done: boolean;
  due_date: string | null;
  assigned_to: string | null;
  assigned_by: string | null;
  scope: string;
  department: "marketing" | "hr" | "development" | "sales" | "operations" | null;
  release_id: string | null;
  created_at: string;
  huddle_id?: string | null;
  huddle_origin?: string | null;
  completed_at?: string | null;
};

export type MatrixPerson = {
  id: string;
  display_name: string | null;
  email: string | null;
  department: MatrixTask["department"];
};

export const QUADRANTS = [
  { key: "do" as const, label: "Do", subtitle: "Urgent and important", urgent: true, important: true },
  { key: "schedule" as const, label: "Schedule", subtitle: "Important, not urgent", urgent: false, important: true },
  { key: "delegate" as const, label: "Delegate", subtitle: "Urgent, not important", urgent: true, important: false },
  { key: "backlog" as const, label: "Backlog", subtitle: "Neither, park it", urgent: false, important: false },
];

export function quadrantOf(task: Pick<MatrixTask, "urgent" | "important">): QuadKey {
  if (task.urgent && task.important) return "do";
  if (!task.urgent && task.important) return "schedule";
  if (task.urgent && !task.important) return "delegate";
  return "backlog";
}

export function flagsFor(key: QuadKey) {
  const quad = QUADRANTS.find((item) => item.key === key) ?? QUADRANTS[0];
  return { urgent: quad.urgent, important: quad.important };
}

export function belongsTo(task: MatrixTask, personId: string) {
  if (task.scope === "team") return false;
  if (task.assigned_to) return task.assigned_to === personId;
  return task.owner_id === personId;
}

export function byDue(a: MatrixTask, b: MatrixTask) {
  if (a.due_date && b.due_date && a.due_date !== b.due_date) return a.due_date < b.due_date ? -1 : 1;
  if (a.due_date && !b.due_date) return -1;
  if (!a.due_date && b.due_date) return 1;
  return a.created_at < b.created_at ? -1 : 1;
}

export function personName(person: MatrixPerson | undefined) {
  return person?.display_name || person?.email || "Teammate";
}

// Quiet due labels so cards do not show a raw date field.
export function dueLabel(due: string | null) {
  if (!due) return "";
  const date = new Date(`${due}T12:00:00`);
  if (Number.isNaN(date.getTime())) return due;
  return date.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}

export function huddleDateLabel(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-CA", {
    timeZone: "America/Toronto",
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function originLabel(origin: string | null | undefined) {
  if (origin === "new") return "New this huddle";
  if (origin === "carried") return "Carried over";
  return "";
}

export function boardPath(personId: string) {
  return `/team.html#/?person=${encodeURIComponent(personId)}`;
}
