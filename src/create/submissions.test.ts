import { describe, expect, it } from "vitest";
import { buildProjectSubmissions, exactIlike, intakeIsProject, isProjectSubmission, projectStatusBadge, type IntakeRow, type ReleaseRow } from "./submissions";

const uid = "11111111-1111-1111-1111-111111111111";
const releaseId = "22222222-2222-2222-2222-222222222222";

const release = (patch: Partial<ReleaseRow> = {}): ReleaseRow => ({
  id: releaseId,
  title: "Night Drive",
  created_at: "2026-12-01T00:00:00.000Z",
  status: "draft",
  client_status: "brief",
  kind: "client",
  user_id: uid,
  creator_email: "ada@example.com",
  answers: { flow: "designlab", intent: "hire" },
  ...patch,
});

describe("project submission badges", () => {
  it("holds a new /start project in review until a teammate unlocks it", () => {
    expect(projectStatusBadge({ clientStatus: "pending_approval", intent: "create", releaseStatus: "draft" })).toBe("Pending review");
    expect(projectStatusBadge({ clientStatus: "brief", intent: "hire" })).toBe("Pending review");
  });
  it("maps the live pipeline onto the four readable badges", () => {
    expect(projectStatusBadge({ clientStatus: "accepted" })).toBe("Approved");
    expect(projectStatusBadge({ clientStatus: "active" })).toBe("In progress");
    expect(projectStatusBadge({ clientStatus: "in_production" })).toBe("In progress");
    expect(projectStatusBadge({ clientStatus: "complete" })).toBe("Completed");
    expect(projectStatusBadge({ releaseStatus: "published" })).toBe("Approved");
    expect(projectStatusBadge({ intakeStatus: "cancelled" })).toBe("Cancelled");
    expect(projectStatusBadge({ intent: "create" })).toBe("In progress");
  });
});

describe("which rows belong on My Submissions", () => {
  it("keeps /start projects and client work, and leaves unfinished wizard drafts out", () => {
    expect(isProjectSubmission(release(), false)).toBe(true);
    expect(isProjectSubmission(release({ kind: "creator", answers: { flow: "designlab", intent: "create" } }), false)).toBe(true);
    expect(isProjectSubmission(release({ kind: "creator", answers: {}, client_status: "brief" }), false)).toBe(false);
    expect(isProjectSubmission(release({ status: "archived" }), false)).toBe(false);
  });
  it("keeps project briefs and skips a shopping cart", () => {
    const brief: IntakeRow = { id: "a", contact_email: "ada@example.com", cart: { flow: "designlab", intent: "hire" } };
    expect(intakeIsProject(brief)).toBe(true);
    expect(intakeIsProject({ id: "b", cart: [{ sku: "retainer" }], message: "Please charge this" })).toBe(false);
  });
});

describe("buildProjectSubmissions", () => {
  it("shows the signed-in person's project once, with a workspace link", () => {
    const intake: IntakeRow = {
      id: "brief-1",
      contact_name: "Ada",
      contact_email: "Ada@Example.com",
      status: "pending",
      release_id: releaseId,
      created_at: "2026-12-02T00:00:00.000Z",
      cart: { flow: "designlab", intent: "hire" },
      message: "Brief from Ada (Artist)\nIdea: A night drive",
    };
    const cards = buildProjectSubmissions(
      [release(), release({ id: "33333333-3333-3333-3333-333333333333", user_id: "other", creator_email: "other@example.com", title: "Not mine" })],
      [intake],
      uid,
      "ada@example.com",
    );
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ title: "Night Drive", badge: "Pending review", workspaceId: releaseId });
  });
  it("shows a brief that has no workspace yet, and a create-project that has no brief row", () => {
    const cards = buildProjectSubmissions(
      [release({ id: "44444444-4444-4444-4444-444444444444", kind: "creator", client_status: "brief", answers: { flow: "designlab", intent: "create" }, title: "Quiet Cut" })],
      [{ id: "brief-2", contact_email: "ada@example.com", contact_name: "Ada", status: "pending", created_at: "2026-11-01T00:00:00.000Z", message: "Brief from Ada (Artist)\nIdea: Poster series", cart: { flow: "designlab", intent: "hire" } }],
      uid,
      "ada@example.com",
    );
    expect(cards.map((card) => card.title)).toEqual(["Quiet Cut", "Poster series"]);
    expect(cards[0].workspaceId).toBe("44444444-4444-4444-4444-444444444444");
    expect(cards[1].workspaceId).toBeNull();
    expect(cards[1].badge).toBe("Pending review");
  });
  it("matches a project stored under the account email when user_id was never set", () => {
    const cards = buildProjectSubmissions(
      [release({ user_id: null, creator_email: "ADA@example.com", client_status: "in_production" })],
      [],
      uid,
      "ada@example.com",
    );
    expect(cards).toHaveLength(1);
    expect(cards[0].badge).toBe("In progress");
  });
});

describe("exactIlike", () => {
  it("keeps underscores from acting as a wildcard", () => {
    expect(exactIlike("a_b%@x.com")).toBe("a\\_b\\%@x.com");
  });
});
