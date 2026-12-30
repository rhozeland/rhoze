import { describe, expect, it } from "vitest";
import { clientUpNext, levelFor, nextAction, progressOf, proposalIncludes, proposalTimeline, statusLabel } from "./portal-model";

describe("client portal", () => {
  it("names the next step in plain words", () => {
    expect(nextAction("accepted")).toBe("Pay in full");
    expect(nextAction("proposal_sent")).toBe("Approve the estimate");
    expect(nextAction("in_production", true)).toBe("Review the cut");
    expect(nextAction("submitted")).toBe("Waiting on Rhozeland");
    expect(nextAction("pending_approval")).toBe("Waiting for approval");
    expect(nextAction("complete")).toBe("Distribute");
    expect(nextAction("completed")).toBe("Distribute");
    expect(nextAction("active")).toBe("Open workspace");
    expect(nextAction("in_production")).toBe("Open workspace");
  });
  it("keeps points as levels, never a coin", () => {
    expect(levelFor(40)).toBe("Bronze");
    expect(levelFor(180)).toBe("Silver");
    expect(levelFor(250)).toBe("Gold");
    expect(statusLabel("in_production")).toBe("Work is underway");
    expect(statusLabel("proposal_sent")).toBe("Your estimate is ready");
    expect(statusLabel("pending_approval")).toBe("Waiting for approval");
    expect(statusLabel("completed")).toBe("Complete");
    expect(progressOf("complete")).toBe(100);
    expect(clientUpNext("proposal_sent")).toBe("Approve the estimate");
    expect(proposalIncludes("Film\nOpening shot")).toEqual(["Film", "Opening shot"]);
    expect(proposalTimeline([], [{ title: "Concept", due_on: "2026-11-21" }])).toEqual([{ title: "Concept", due_on: "2026-11-21" }]);
  });
});
