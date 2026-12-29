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
  line_items: [
    { label: "Night film", qty: 1, unit_cents: 200000 },
    { label: "Location stills", qty: 1, unit_cents: 50000 },
  ],
};

export const ADMIN_PREVIEW_UPDATES = [
  { id: "u1", body: "The estimate is ready for Ada to review." },
];

export const ADMIN_PREVIEW_DELIVERABLES = [
  { id: "d1", title: "Opening shot", status: "in_review" },
];

export const ADMIN_PREVIEW_CALLS = [
  { booking_id: "c1", slot_start: "2027-01-08T15:00:00.000Z", meet_url: "https://meet.example.com/night-drive" },
];

export const ADMIN_PREVIEW_INVOICE = {
  id: "inv1",
  amount_cents: 250000,
  status: "unpaid",
  public_url: "",
};

export const ADMIN_PREVIEW_PHASES = [
  { id: "p1", title: "Concept", due_on: "2027-01-22", status: "done", position: 1 },
  { id: "p2", title: "Production", due_on: "2027-02-12", status: "in_progress", position: 2 },
  { id: "p3", title: "Delivery", due_on: "2027-03-01", status: "upcoming", position: 3 },
];

export const ADMIN_PREVIEW_FILES = [
  { id: "fold1", name: "Drafts", kind: "folder", audience: "team", is_folder: true, drive_file_id: "fold1" },
  { id: "f1", name: "Cut 2", kind: "drive", audience: "team", drive_parent_id: "fold1", mime_type: "video/mp4", thumbnail_url: "/images/holy-water-thumb.jpg" },
  { id: "f2", name: "Finals", kind: "folder", audience: "team_and_client", is_folder: true, drive_file_id: "f2" },
  { id: "f3", name: "Location still", kind: "deliverable", audience: "team_and_client", mime_type: "image/jpeg", thumbnail_url: "/images/cozal-holy-water-thumb.webp" },
];
