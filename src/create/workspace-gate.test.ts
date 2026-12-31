import { describe, expect, it } from "vitest";
import { canDistribute, clientPreviewAllowed, isPendingApproval, linkLabel, linkState, workspaceDemoStatus } from "./workspace-gate";

describe("workspace approval gate", () => {
  it("previews pending, approved, and complete from the demo query", () => {
    expect(workspaceDemoStatus("pending")).toBe("pending_approval");
    expect(workspaceDemoStatus("approved")).toBe("active");
    expect(workspaceDemoStatus("complete")).toBe("complete");
    expect(workspaceDemoStatus("create")).toBeNull();
    expect(typeof clientPreviewAllowed()).toBe("boolean");
  });
  it("keeps a new brief locked and a finished project distributable", () => {
    expect(isPendingApproval("pending_approval")).toBe(true);
    expect(isPendingApproval("brief")).toBe(true);
    expect(isPendingApproval("active")).toBe(false);
    expect(canDistribute("complete")).toBe(true);
    expect(canDistribute("completed")).toBe(true);
    expect(canDistribute("active")).toBe(false);
  });
  it("names the rhozeland.app connection in plain words", () => {
    expect(linkState(null)).toBe("none");
    expect(linkState({ status: "sent" })).toBe("sent");
    expect(linkState({ status: "linked", rhozeos_user_id: "os-1" })).toBe("linked");
    // Live rows have no status column. A RhozeOS user id still means connected.
    expect(linkState({ rhozeos_user_id: "os-1" })).toBe("linked");
    expect(linkState({ rhozeos_user_id: null })).toBe("sent");
    expect(linkLabel("linked")).toBe("Connected to rhozeland.app");
    expect(linkLabel("none")).toContain("Not connected");
  });
});
