// Sample timesheet data for local preview and screenshots. Names, projects, and
// figures are invented. Nothing here is written to the database.

export const PREVIEW_MEMBER_ID = "preview-member-alex";
export const PREVIEW_ADMIN_ID = "preview-admin-sam";

export const previewPeople = [
  { id: PREVIEW_MEMBER_ID, display_name: "Alex Rivera", alias: "Alex", email: "alex.rivera@example.test", hourly_rate_cents: 2500 },
  { id: "preview-member-jordan", display_name: "Jordan Hale", alias: "Jordan", email: "jordan.hale@example.test", hourly_rate_cents: 2500 },
  { id: PREVIEW_ADMIN_ID, display_name: "Sam Chen", alias: "Sam", email: "sam.chen@example.test", hourly_rate_cents: 3000 },
];

// Community sample accounts have contractor payroll rows and no team role.
// Payroll screens must hide them without deleting the leftover rows.
export const previewCommunityContractors = [
  { id: "preview-community-riley", display_name: "Riley Chen", alias: "Riley", email: "riley.chen@example.test", roles: ["client"], payroll: { worker_type: "contractor", province: "ON" } },
  { id: "preview-community-morgan", display_name: "Morgan Ellis", alias: "Morgan", email: "morgan.ellis@example.test", roles: ["client"], payroll: { worker_type: "contractor", province: "ON" } },
];

export const previewPeriod = {
  id: "preview-period-1",
  label: "Dec 14 – Dec 27, 2026",
  start_date: "2026-12-14",
  end_date: "2026-12-27",
  pay_date: "2026-12-30",
  is_open: true,
  closed_at: null,
};

export const previewPastPeriod = {
  id: "preview-period-0",
  label: "Nov 30 – Dec 13, 2026",
  start_date: "2026-11-30",
  end_date: "2026-12-13",
  pay_date: "2026-12-16",
  is_open: true,
  closed_at: null,
};

export const previewProjects = [
  { id: "preview-project-harbor", title: "Harbor Lights short" },
  { id: "preview-project-studio", title: "Studio site refresh" },
];

export const previewLegacyProjects = [
  { id: "preview-legacy-pack", title: "Sample merch pack" },
];

export const previewObjectives = [
  { id: "preview-obj-1", title: "Ship the Harbor Lights cut", key: "harbor-cut" },
  { id: "preview-obj-2", title: "Keep the team board current", key: "board-current" },
];

export const previewTasks = [
  { id: "preview-task-1", title: "Picture lock Harbor Lights", done: true, owner_id: PREVIEW_MEMBER_ID, objective_id: "preview-obj-1", release_id: "preview-project-harbor" },
  { id: "preview-task-2", title: "Export captioned review file", done: false, owner_id: PREVIEW_MEMBER_ID, objective_id: "preview-obj-1", release_id: "preview-project-harbor" },
  { id: "preview-task-3", title: "Update the Friday huddle notes", done: true, owner_id: PREVIEW_MEMBER_ID, objective_id: "preview-obj-2", release_id: null },
];

export const previewDeliverables = [
  { id: "preview-del-1", title: "Harbor Lights review cut", release_id: "preview-project-harbor", status: "in_review" },
];

export const previewTimesheet = {
  id: "preview-sheet-alex",
  user_id: PREVIEW_MEMBER_ID,
  period_id: previewPeriod.id,
  status: "draft",
  work_summary: "Locked the Harbor Lights review cut and cleaned the Friday huddle notes.",
  huddle_progress: "Harbor Lights cut is in review. Board stayed current after Friday.",
  kpi_progress: "1) Review cut exported. 2) Captions drafted. 3) Huddle notes posted the same day.",
  blockers: "Waiting on a music cue from the sample composer.",
  next_period_goals: "Finish captions and send the client review link.",
  notes: null,
  standard_version: 1,
  submitted_at: null,
  approved_at: null,
};

export const previewEntries = [
  {
    id: "preview-entry-1",
    timesheet_id: previewTimesheet.id,
    deliverable: "Picture-locked the Harbor Lights review cut and exported a caption draft.",
    work_type: "standard",
    rate_amount_cents: 2500,
    hours: 4.5,
    expense_cents: 0,
    day: "2026-12-16",
    start_time: "2026-12-16T14:00:00.000Z",
    end_time: "2026-12-16T18:30:00.000Z",
    project_id: null,
    release_id: "preview-project-harbor",
    internal_area: null,
    huddle_objective_id: "preview-obj-1",
    task_id: "preview-task-1",
    proof_url: "https://example.test/harbor-lights-review",
    drive_url: "",
    entry_kind: "deliverable",
    notes: null,
  },
  {
    id: "preview-entry-2",
    timesheet_id: previewTimesheet.id,
    deliverable: "Updated Friday huddle notes and filed the sample shot list.",
    work_type: "standard",
    rate_amount_cents: 2500,
    hours: 1.25,
    expense_cents: 0,
    day: "2026-12-18",
    start_time: "2026-12-18T16:00:00.000Z",
    end_time: "2026-12-18T17:15:00.000Z",
    project_id: null,
    release_id: null,
    internal_area: "huddle",
    huddle_objective_id: "preview-obj-2",
    task_id: "preview-task-3",
    proof_url: "",
    drive_url: "",
    entry_kind: "routine",
    notes: null,
  },
  {
    id: "preview-entry-3",
    timesheet_id: previewTimesheet.id,
    deliverable: "Cut selects for the studio site refresh hero loop.",
    work_type: "standard",
    rate_amount_cents: 2500,
    hours: 3,
    expense_cents: 0,
    day: "2026-12-21",
    start_time: "2026-12-21T15:00:00.000Z",
    end_time: "2026-12-21T18:00:00.000Z",
    project_id: null,
    release_id: "preview-project-studio",
    internal_area: null,
    huddle_objective_id: "preview-obj-2",
    task_id: null,
    proof_url: "https://example.test/studio-hero-selects",
    drive_url: "",
    entry_kind: "deliverable",
    notes: null,
  },
  {
    id: "preview-entry-4",
    timesheet_id: previewTimesheet.id,
    deliverable: "Paid the caption vendor and kept the receipt with the project.",
    work_type: "reimbursement",
    rate_amount_cents: 0,
    hours: 0,
    expense_cents: 4200,
    day: "2026-12-18",
    start_time: null,
    end_time: null,
    project_id: null,
    release_id: "preview-project-harbor",
    internal_area: null,
    huddle_objective_id: "preview-obj-1",
    task_id: null,
    proof_url: "",
    drive_url: "",
    entry_kind: "routine",
    notes: null,
  },
  {
    id: "preview-entry-5",
    timesheet_id: previewTimesheet.id,
    deliverable: "Delivered the Harbor Lights title card as a flat-fee block.",
    work_type: "project",
    rate_amount_cents: 5000,
    hours: 2,
    expense_cents: 0,
    day: "2026-12-22",
    start_time: null,
    end_time: null,
    project_id: null,
    release_id: "preview-project-harbor",
    internal_area: null,
    huddle_objective_id: "preview-obj-1",
    task_id: null,
    proof_url: "https://example.test/harbor-lights-title",
    drive_url: "",
    entry_kind: "deliverable",
    notes: null,
  },
];

export const previewFiles = [
  {
    id: "preview-file-1",
    entry_id: "preview-entry-1",
    timesheet_id: previewTimesheet.id,
    user_id: PREVIEW_MEMBER_ID,
    file_name: "harbor-lights-review-cut.jpg",
    mime: "image/jpeg",
    size_bytes: 82400,
    storage_path: "preview/harbor-lights-review-cut.jpg",
    preview_url: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='640' height='360'><rect width='100%' height='100%' fill='%23d9d9d9'/><text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle' font-size='36' fill='%23666'>Harbor Lights cut</text></svg>",
  },
];

export const previewFeedback = [
  {
    id: "preview-feedback-1",
    timesheet_id: previewTimesheet.id,
    author_id: PREVIEW_ADMIN_ID,
    body: "Clear period. Please add the caption file link before the next huddle.",
    carry_to_huddle: true,
    created_at: "2026-12-28T15:00:00.000Z",
  },
];

export const previewQualityFeedback: typeof previewFeedback = [];

// Weak sample sheet for quality-check screenshots. Invented, never written.
export const previewQualityTimesheet = {
  ...previewTimesheet,
  work_summary: "",
  huddle_progress: "",
  kpi_progress: "",
  blockers: "",
  next_period_goals: "",
};

export const previewQualityEntries = [
  {
    ...previewEntries[0],
    id: "preview-quality-1",
    deliverable: "misc",
    hours: 2,
    proof_url: "",
    huddle_objective_id: null,
    task_id: null,
    release_id: null,
    internal_area: null,
    entry_kind: "deliverable",
  },
  {
    ...previewEntries[1],
    id: "preview-quality-2",
    deliverable: "Checked email",
    hours: 5,
    start_time: "2026-12-16T15:00:00.000Z",
    end_time: "2026-12-16T16:00:00.000Z",
    huddle_objective_id: null,
    task_id: null,
  },
  {
    ...previewEntries[1],
    id: "preview-quality-3",
    deliverable: "Checked email",
    hours: 1,
    start_time: "2026-12-16T15:30:00.000Z",
    end_time: "2026-12-16T16:30:00.000Z",
  },
];

export const previewAdminSheets = [
  {
    ...previewTimesheet,
    status: "submitted",
    submitted_at: "2026-12-28T18:00:00.000Z",
    profile: previewPeople[0],
    entry_count: previewEntries.length,
    total_hours: 10.75,
    total_expenses: 4200,
    total_payroll: 31075,
  },
  {
    id: "preview-sheet-jordan",
    user_id: "preview-member-jordan",
    period_id: previewPeriod.id,
    status: "draft",
    work_summary: "",
    huddle_progress: "",
    kpi_progress: "",
    blockers: "",
    next_period_goals: "",
    profile: previewPeople[1],
    entry_count: 1,
    total_hours: 2,
    total_expenses: 0,
    total_payroll: 5000,
    submitted_at: null,
    approved_at: null,
  },
];
