import { describe, expect, it } from "vitest";
import { levelFor, nextAction, progressOf, statusLabel } from "./portal-model";

describe("client portal", () => {
  it("names the next step in plain words", () => {
    expect(nextAction("accepted")).toBe("Pay deposit");
    expect(nextAction("proposal_sent")).toBe("Review proposal");
    expect(nextAction("in_production", true)).toBe("Review deliverable");
    expect(nextAction("submitted")).toBe("Waiting on Rhozeland");
    expect(nextAction("pending_approval")).toBe("Waiting for admin approval");
    expect(nextAction("complete")).toBe("Distribute");
    expect(nextAction("completed")).toBe("Distribute");
    expect(nextAction("active")).toBe("Approve roadmap");
  });
  it("keeps points as levels, never a coin", () => {
    expect(levelFor(40)).toBe("Bronze");
    expect(levelFor(180)).toBe("Silver");
    expect(levelFor(250)).toBe("Gold");
    expect(statusLabel("in_production")).toBe("In production");
    expect(statusLabel("pending_approval")).toBe("Pending approval");
    expect(statusLabel("completed")).toBe("Complete");
    expect(progressOf("complete")).toBe(100);
  });
});
