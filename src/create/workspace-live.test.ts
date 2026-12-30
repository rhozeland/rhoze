import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("live workspace tabs", () => {
  it("renders real deliverables, updates, files, pay, and calls", () => {
    const page = readFileSync("src/create/client-workspace.tsx", "utf8");
    const dash = readFileSync("src/create/ProjectDashboard.tsx", "utf8");
    expect(page).toContain("LiveDeliverables");
    expect(page).toContain("<UpdateFeed");
    expect(page).toContain('["files", "Files"]');
    expect(page).not.toContain('["updates", "Updates"]');
    expect(page).toContain("proposalIncludes");
    expect(dash).toContain("Stage timeline");
    expect(page).not.toContain("rz-road-rows");
    expect(page).not.toContain("Scroll sideways");
    expect(page).toContain("Upload a file");
    expect(page).toContain("Need a Square invoice?");
    expect(page).toContain("ProjectBooking");
    expect(page).toContain("empty={blank}");
    expect(page).toContain("Approve estimate");
    expect(page).toContain("canAccept");
    expect(page).not.toContain("rz-road-plain");
    expect(page).not.toContain("GlassStage");
    expect(page).not.toContain("Pay deposit");
    expect(page).not.toContain("Updates from Rhozeland appear here.");
    expect(page).toContain("WorkspaceFiles");
    expect(page).toContain("Loading files");
    expect(page).toContain("Loading payments");
    expect(page).toContain('month: "short"');
    expect(page).toContain("No invoices yet");
    expect(page).not.toContain("#7CD5F0");
    expect(page).not.toContain("web_view_link) { window.open");
    expect(page).toContain("google-drive-workspace-files");
    expect(page).toContain("ProjectDashboard");
    expect(page).toContain("WorkspaceChat");
    expect(page).toContain("rz-project-nav");
  });

  it("lets the team post deliverables and updates from the projects desk", () => {
    const desk = readFileSync("src/team/pages/Projects.tsx", "utf8");
    expect(desk).toContain("rz_post_deliverable");
    expect(desk).toContain("rz_post_update");
    expect(desk).toContain("Manage project");
    expect(desk).toContain("google-drive-project-folder");
    expect(desk).not.toContain("Send proposal and invoice");
  });

  it("books /start calls against busy slots and the project", () => {
    const start = readFileSync("src/start/StartIntake.tsx", "utf8");
    expect(start).toContain("list_busy_slots");
    expect(start).toContain("book_project_call");
    expect(start).toContain("calReady={calReady}");
    expect(start).not.toContain("slotsForDay(day, [])");
    expect(start).not.toContain("slotsForDay(day, busySlots).slice(0, 8)");
  });
});
