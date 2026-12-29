// Shared rules for the priority matrix: who a card belongs to, which quadrant it sits in, and how dates read.

export type QuadKey = "do" | "schedule" | "delegate" | "backlog";

export type MatrixTask = {
  id: string;
  owner_id: string;
  title: string;
  detail?: string | null;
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
  carried_from?: string | null;
  completed_at?: string | null;
  huddle_group?: string | null;
  objective_id?: string | null;
  quadrant_manual?: boolean | null;
};

export type TeamObjective = {
  id: string;
  key: string;
  title: string;
  detail?: string | null;
  owner_id?: string | null;
  sort_order: number;
  is_leading: boolean;
  active: boolean;
};

export type PersonProgress = {
  open: number;
  done: number;
  carried: number;
  overdue: number;
  completedSinceHuddle: number;
};

export type HuddleAnalysis = {
  themes: string[];
  risks: string[];
  next: string[];
};

export type MatrixPerson = {
  id: string;
  display_name: string | null;
  email: string | null;
  department: MatrixTask["department"];
  avatar_url?: string | null;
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

export function firstName(person: MatrixPerson | undefined) {
  const name = personName(person);
  return name.split(/\s+/)[0] || name;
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

export function originLabel(origin: string | null | undefined, carriedFrom?: string | null) {
  if (carriedFrom) return `Carried from ${carriedFrom}`;
  if (origin === "new") return "New";
  if (origin === "carried") return "Carried over";
  return "";
}

// Decisions may arrive as a list, a JSON string, or plain lines.
export function decisionList(value: unknown): string[] {
  if (!value) return [];
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) return parsed.map((item) => String(item).trim()).filter(Boolean);
    } catch {
      /* plain text */
    }
    return trimmed.split(/\n+/).map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

// A roster member with only carried-over open work still gets a personal recap.
export function recapPeople(roster: MatrixPerson[], tasks: MatrixTask[]) {
  return roster.filter((person) => tasks.some((task) => belongsTo(task, person.id) && !task.done));
}

export function boardPath(personId: string) {
  return `/team.html#/?person=${encodeURIComponent(personId)}`;
}

export function onCoreBoard(task: MatrixTask) {
  return !task.huddle_group || task.huddle_group === "team";
}

// Recap cards group a person's open work by the same four priorities as the board.
export function recapGroups(tasks: MatrixTask[], personId: string) {
  const mine = tasks.filter((task) => belongsTo(task, personId) && !task.done && onCoreBoard(task)).sort(byDue);
  return QUADRANTS.map((quad) => ({
    key: quad.key,
    label: quad.label,
    items: mine.filter((task) => quadrantOf(task) === quad.key),
  })).filter((group) => group.items.length > 0);
}

// Keep the Developers briefing off the page until that group actually has people or work.
export function developersReady(memberCount: number, itemCount: number) {
  return memberCount > 0 || itemCount > 0;
}

// Counts come only from the board. No invented scores.
export function personProgress(tasks: MatrixTask[], personId: string, huddleAt: string | null, today = new Date().toISOString().slice(0, 10)): PersonProgress {
  const mine = tasks.filter((task) => belongsTo(task, personId) && onCoreBoard(task));
  const open = mine.filter((task) => !task.done);
  return {
    open: open.length,
    done: mine.filter((task) => task.done).length,
    carried: open.filter((task) => task.huddle_origin === "carried" || !!task.carried_from).length,
    overdue: open.filter((task) => !!task.due_date && task.due_date < today).length,
    completedSinceHuddle: mine.filter((task) => task.done && !!task.completed_at && !!huddleAt && task.completed_at >= huddleAt).length,
  };
}

export function objectiveProgress(tasks: MatrixTask[], objectiveId: string) {
  const linked = tasks.filter((task) => task.objective_id === objectiveId && onCoreBoard(task));
  return {
    total: linked.length,
    done: linked.filter((task) => task.done).length,
    open: linked.filter((task) => !task.done).length,
  };
}

export function analysisOf(value: unknown): HuddleAnalysis {
  const empty = { themes: [], risks: [], next: [] };
  if (!value || typeof value !== "object") return empty;
  const row = value as Record<string, unknown>;
  const list = (key: string) => Array.isArray(row[key]) ? (row[key] as unknown[]).map((item) => String(item).trim()).filter(Boolean) : [];
  return { themes: list("themes"), risks: list("risks"), next: list("next") };
}
