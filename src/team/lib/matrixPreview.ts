// Invented preview board. Names, ids, and notes are fake and never written to the database.
import type { MatrixPerson, MatrixTask, TeamObjective } from "./priorityMatrix";

export const PREVIEW_ME = "preview-alex";
export const PREVIEW_VANSHIKA = "preview-jordan";

export const previewPeople: MatrixPerson[] = [
  { id: "preview-alex", display_name: "Alex Rivera", email: "alex.rivera@example.test", department: "operations" },
  { id: "preview-jordan", display_name: "Jordan Hale", email: "jordan.hale@example.test", department: "marketing" },
  { id: "preview-sam", display_name: "Sam Chen", email: "sam.chen@example.test", department: "development" },
];

export const previewTasks: MatrixTask[] = [
  { id: "task-1", owner_id: "preview-alex", title: "Send the Harbor Lights review notes", detail: "One sentence on what changed.", urgent: true, important: true, done: false, due_date: "2026-12-30", assigned_to: null, assigned_by: null, scope: "personal", department: "operations", release_id: null, created_at: "2026-12-28T15:00:00Z", objective_id: "obj-cut" },
  { id: "task-2", owner_id: "preview-alex", title: "File the caption export", detail: "Keep the review copy with the project.", urgent: false, important: true, done: false, due_date: "2027-01-03", assigned_to: null, assigned_by: null, scope: "personal", department: "operations", release_id: null, created_at: "2026-12-28T15:00:00Z", objective_id: "obj-cut" },
  { id: "task-3", owner_id: "preview-jordan", title: "Draft the Friday huddle note", detail: "Three lines is enough.", urgent: true, important: false, done: false, due_date: null, assigned_to: null, assigned_by: null, scope: "personal", department: "marketing", release_id: null, created_at: "2026-12-28T15:00:00Z", objective_id: "obj-huddle" },
  { id: "task-4", owner_id: "preview-sam", title: "Park the unused export preset", detail: "Leave it in backlog until the next cut.", urgent: false, important: false, done: false, due_date: null, assigned_to: null, assigned_by: null, scope: "personal", department: "development", release_id: null, created_at: "2026-12-28T15:00:00Z", huddle_origin: "carried", carried_from: "Dec 14" },
  { id: "task-5", owner_id: "preview-jordan", title: "Schedule the review call", detail: "Pick a time after the cut is ready.", urgent: false, important: true, done: false, due_date: null, assigned_to: null, assigned_by: null, scope: "personal", department: "marketing", release_id: null, created_at: "2026-12-28T15:00:00Z" },
  { id: "task-6", owner_id: "preview-jordan", title: "File the old caption draft", detail: "Keep it until the new export lands.", urgent: false, important: false, done: false, due_date: null, assigned_to: null, assigned_by: null, scope: "personal", department: "marketing", release_id: null, created_at: "2026-12-28T15:00:00Z" },
];

export const previewObjectives: TeamObjective[] = [
  { id: "obj-cut", key: "harbor-cut", title: "Finish the Harbor Lights review cut", owner_id: "preview-alex", sort_order: 1, is_leading: true, active: true },
  { id: "obj-huddle", key: "friday-note", title: "Keep the Friday huddle note current", owner_id: "preview-jordan", sort_order: 2, is_leading: false, active: true },
];

export const previewHuddle = {
  id: "preview-huddle",
  title: "Team Huddle",
  held_at: "2026-12-28T17:00:00Z",
  summary: "The sample board is ready for review. Nothing here is a real client note.",
  decisions: ["Keep the review cut moving before the next huddle."],
  notes: null,
  notes_url: null,
};

export const previewHistory = [
  previewHuddle,
  { id: "preview-huddle-older", title: "Team Huddle", held_at: "2026-12-14T17:00:00Z", summary: "The previous sample huddle left the caption export open.", decisions: ["Finish the review notes first."] },
];
