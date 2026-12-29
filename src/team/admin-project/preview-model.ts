// Fake sample data for the admin project preview. No real client names or folder ids.

export const ADMIN_PREVIEW = {
  id: "preview",
  title: "Night Drive",
  creator_name: "Ada",
  creator_email: "ada@example.com",
  client_status: "proposal_sent",
  assigned_to: "",
  priority: "normal",
  email_notifications_enabled: false,
  drive_folder_id: null as string | null,
};

export const ADMIN_PREVIEW_ESTIMATE = {
  id: "est1",
  scope: "A night film, told in one drive.\nOpening shot\nLocation stills\nFinal cut",
  price_cents: 250000,
  status: "sent",
  valid_until: "2027-01-15",
};

export const ADMIN_PREVIEW_INVOICE = {
  id: "inv1",
  amount_cents: 250000,
  status: "unpaid",
  public_url: "",
};

export const ADMIN_PREVIEW_PHASES = [
  { id: "p1", title: "Concept", due_on: "2026-11-21", status: "done", position: 1 },
  { id: "p2", title: "Production", due_on: "2026-12-09", status: "in_progress", position: 2 },
  { id: "p3", title: "Delivery", due_on: "2026-12-19", status: "upcoming", position: 3 },
];

export const ADMIN_PREVIEW_FILES = [
  { id: "fold1", name: "Drafts", kind: "folder", audience: "team", is_folder: true, drive_file_id: "fold1" },
  { id: "f1", name: "Cut 2", kind: "drive", audience: "team", drive_parent_id: "fold1" },
  { id: "f2", name: "Finals", kind: "folder", audience: "team_and_client", is_folder: true, drive_file_id: "f2" },
];
