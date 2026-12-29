import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("live workspace tabs", () => {
  it("renders real deliverables, updates, files, pay, and calls", () => {
    const page = readFileSync("src/create/client-workspace.tsx", "utf8");
    expect(page).toContain("LiveDeliverables");
    expect(page).toContain("<UpdateFeed");
    expect(page).toContain('["files", "Files"]');
    expect(page).not.toContain('["updates", "Updates"]');
    expect(page).toContain("Not started. The plan opens after payment.");
    expect(page).toContain("proposalIncludes");
    expect(page).toContain("rz-road-grid");
    expect(page).not.toContain("Scroll sideways");
    expect(page).toContain("Upload a file");
    expect(page).toContain("Pay in full");
    expect(page).toContain("ProjectBooking");
    expect(page).toContain("empty={blank}");
    expect(page).toContain("Accept proposal");
    expect(page).toContain("canAccept");
    expect(page).toContain("rz-road-plain");
    expect(page).not.toContain("GlassStage");
    expect(page).not.toContain("Pay deposit");
    expect(page).not.toContain("Updates from Rhozeland appear here.");
    expect(page).toContain("rz-file-grid");
    expect(page).toContain("fileMark(f.kind)");
    expect(page).toContain("Loading files");
    expect(page).toContain("Loading payments");
    expect(page).toContain('month: "short"');
    expect(page).toContain("No invoices yet");
    expect(page).not.toContain("#7CD5F0");
    expect(page).not.toContain("web_view_link) { window.open");
    expect(page).toContain("google-drive-workspace-files");
  });

  it("lets the team post deliverables and updates from the projects desk", () => {
    const desk = readFileSync("src/team/pages/Projects.tsx", "utf8");
    expect(desk).toContain("rz_post_deliverable");
    expect(desk).toContain("rz_post_update");
    expect(desk).toContain("square-create-invoice");
    expect(desk).toContain("google-drive-project-folder");
    expect(desk).toContain("Full price in CAD");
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
