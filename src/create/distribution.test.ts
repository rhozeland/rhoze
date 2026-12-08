import { describe, it, expect } from "vitest";
import { buildHandoff, defaultHandoffForm, pitchUrl, RHOZEOS_APP_BASE } from "./distribution";

describe("send to distribution", () => {
  it("defaults to open for backers with the token link off", () => {
    const f = defaultHandoffForm("A film about Toronto");
    expect(f.openForBackers).toBe(true);
    expect(f.tokenOn).toBe(false);
  });
  it("treats the funding goal as optional", () => {
    const { row } = buildHandoff("p1", defaultHandoffForm("A film about Toronto"));
    expect(row).toMatchObject({ project_id: "p1", goal_cad: null, open_for_backers: true, token_address: null, status: "sent" });
  });
  it("saves a CAD goal when given", () => {
    expect(buildHandoff("p1", { ...defaultHandoffForm("Pitch"), goal: "12,500" }).row?.goal_cad).toBe(12500);
  });
  it("never saves a token address while the token link is off", () => {
    const f = { ...defaultHandoffForm("Pitch"), tokenAddress: "7khGn21aGKKAPi1LZF5EsdECdtyDcnYHtMKELrZDpump" };
    expect(buildHandoff("p1", f).row?.token_address).toBeNull();
  });
  it("rejects a bad token address when the token link is on", () => {
    expect(buildHandoff("p1", { ...defaultHandoffForm("Pitch"), tokenOn: true, tokenAddress: "nope" }).error).toBeTruthy();
  });
  it("requires a pitch", () => {
    expect(buildHandoff("p1", defaultHandoffForm("  ")).error).toBeTruthy();
  });
  it("links to the RhozeOS pitch for the project", () => {
    expect(RHOZEOS_APP_BASE).toMatch(/^https:\/\/[^/]+$/);
    expect(pitchUrl("abc")).toBe(`${RHOZEOS_APP_BASE}/pitch/abc?from=rhozeland`);
  });
});
