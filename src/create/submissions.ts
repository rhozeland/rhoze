// My Submissions lists two different piles: projects sent from /start, and Get Featured applications.
// /start writes a release (releases.user_id + creator_email) and a brief (intake_requests.contact_email).
// Get Featured writes featured_applications. This file only decides which rows belong on the page and what badge they wear.

export type ProjectBadge = "Pending review" | "Approved" | "In progress" | "Completed" | "Cancelled";

export type ReleaseRow = {
  id: string;
  title?: string | null;
  created_at?: string | null;
  status?: string | null;
  client_status?: string | null;
  kind?: string | null;
  user_id?: string | null;
  creator_email?: string | null;
  answers?: { flow?: string; intent?: string } | null;
};

export type IntakeRow = {
  id: string;
  contact_name?: string | null;
  contact_email?: string | null;
  message?: string | null;
  status?: string | null;
  release_id?: string | null;
  created_at?: string | null;
  cart?: { flow?: string; intent?: string } | unknown[] | null;
};

export type ProjectSubmission = {
  key: string;
  title: string;
  submittedAt: string;
  badge: ProjectBadge;
  workspaceId: string | null;
};

const REVIEW = new Set(["pending_approval", "brief", "submitted", "in_review", "estimate_sent", "proposal_sent", "pending", "new", "concierge"]);
const APPROVED = new Set(["accepted", "deposit_pending", "deposit_paid", "paid", "converted", "approved"]);
const PROGRESS = new Set(["active", "in_production", "paused", "delivered"]);
const DONE = new Set(["completed", "complete"]);
const STOP = new Set(["cancelled", "canceled", "declined", "rejected"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** ilike pattern that matches this address and nothing else. Underscores stay literal. */
export function exactIlike(value: string) {
  return value.trim().replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

function norm(value: string | null | undefined) {
  return (value || "").trim().toLowerCase();
}

function bucket(value: string): ProjectBadge | null {
  if (STOP.has(value)) return "Cancelled";
  if (DONE.has(value)) return "Completed";
  if (PROGRESS.has(value)) return "In progress";
  if (APPROVED.has(value)) return "Approved";
  return null;
}

/** Fold the project pipeline into the four badges people can read at a glance. */
export function projectStatusBadge(input: {
  clientStatus?: string | null;
  intakeStatus?: string | null;
  releaseStatus?: string | null;
  intent?: string | null;
}): ProjectBadge {
  const client = norm(input.clientStatus);
  const intake = norm(input.intakeStatus);
  const stopped = bucket(client) || (!client ? bucket(intake) : null);
  if (stopped) return stopped;
  // /start now parks every brief on pending_approval until a teammate unlocks it.
  if (REVIEW.has(client) || REVIEW.has(intake)) return "Pending review";
  // A published project is already out in the world, so it is past review.
  if (norm(input.releaseStatus) === "published") return "Approved";
  // Older create-project rows opened a private room without a review status.
  if (norm(input.intent) === "create") return "In progress";
  return "Pending review";
}

export function badgeClass(badge: ProjectBadge) {
  if (badge === "Pending review") return "pending";
  if (badge === "Approved") return "approved";
  if (badge === "In progress") return "progress";
  if (badge === "Completed") return "done";
  return "cancelled";
}

/** A release counts as a submission when /start filed it, or the team is treating it as client work. */
export function isProjectSubmission(release: ReleaseRow, linkedIntake: boolean) {
  if (!release.id || norm(release.status) === "archived") return false;
  if (linkedIntake || norm(release.kind) === "client") return true;
  return release.answers?.flow === "designlab";
}

/** Briefs from the public form count. A shopping cart with no project attached does not. */
export function intakeIsProject(row: IntakeRow) {
  if (row.release_id) return true;
  const cart = row.cart;
  if (cart && typeof cart === "object" && !Array.isArray(cart)) {
    if (cart.flow === "designlab" || cart.intent === "hire" || cart.intent === "create") return true;
  }
  const message = row.message || "";
  return message.startsWith("Brief from ") || message.includes("\nIdea:");
}

function intakeTitle(row: IntakeRow) {
  const idea = (row.message || "").split("\n").find((line) => line.startsWith("Idea:"));
  if (idea) {
    const text = idea.slice(5).trim();
    if (text) return text.slice(0, 120);
  }
  const name = (row.contact_name || "").trim();
  return name ? `${name}'s project` : "Untitled project";
}

function ownsRelease(row: ReleaseRow, uid: string, email: string) {
  if (row.user_id && row.user_id === uid) return true;
  return !!email && norm(row.creator_email) === email;
}

/** One card per project. A brief and its workspace stay on the same card. */
export function buildProjectSubmissions(releases: ReleaseRow[], intakes: IntakeRow[], uid: string, email: string): ProjectSubmission[] {
  const mail = norm(email);
  const mine = new Map<string, ReleaseRow>();
  for (const row of releases) {
    if (row?.id && ownsRelease(row, uid, mail) && !mine.has(row.id)) mine.set(row.id, row);
  }
  const projectIntakes = intakes.filter((row) => !!mail && norm(row.contact_email) === mail && intakeIsProject(row));
  const linked = new Set(projectIntakes.map((row) => row.release_id).filter((id): id is string => !!id));
  const cards: ProjectSubmission[] = [];
  const seen = new Set<string>();
  const seenKeys = new Set<string>();

  for (const intake of projectIntakes) {
    const release = intake.release_id ? mine.get(intake.release_id) : undefined;
    const workspaceId = workspaceHref(release?.id || intake.release_id || null);
    const key = workspaceId ? `rel-${workspaceId}` : `in-${intake.id}`;
    // Two briefs for one workspace stay one card.
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    if (workspaceId) seen.add(workspaceId);
    cards.push({
      key,
      title: (release?.title || "").trim() || intakeTitle(intake),
      submittedAt: intake.created_at || release?.created_at || "",
      badge: projectStatusBadge({
        clientStatus: release?.client_status,
        intakeStatus: intake.status,
        releaseStatus: release?.status,
        intent: release?.answers?.intent,
      }),
      workspaceId,
    });
  }

  for (const release of mine.values()) {
    if (seen.has(release.id) || !isProjectSubmission(release, linked.has(release.id))) continue;
    cards.push({
      key: `rel-${release.id}`,
      title: (release.title || "").trim() || "Untitled project",
      submittedAt: release.created_at || "",
      badge: projectStatusBadge({
        clientStatus: release.client_status,
        releaseStatus: release.status,
        intent: release.answers?.intent,
      }),
      workspaceId: workspaceHref(release.id),
    });
  }

  const stamp = (iso: string) => {
    const time = Date.parse(iso || "");
    return Number.isNaN(time) ? 0 : time;
  };
  return cards.sort((a, b) => stamp(b.submittedAt) - stamp(a.submittedAt) || a.title.localeCompare(b.title));
}

/** Workspace links only open a real project id. */
export function workspaceHref(id: string | null | undefined) {
  return id && UUID.test(id) ? id : null;
}
