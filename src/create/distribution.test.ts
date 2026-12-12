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
    const fromEnv = String(import.meta.env.VITE_RHOZEOS_APP_BASE || "").replace(/\/+$/, "");
    const expected = !fromEnv || /lovable\.app|atlas/i.test(fromEnv) ? "https://app.rhozeland.com" : fromEnv;
    expect(RHOZEOS_APP_BASE).toBe(expected);
    const url = new URL(pitchUrl({ id: "abc", title: "Just Call Me", creator_name: "Ess B", slug: "just-call-me-ess-b", cover_url: "https://example.com/cover.jpg" }, defaultHandoffForm("A new single")));
    expect(url.pathname).toBe("/pitch");
    expect(Object.fromEntries(url.searchParams)).toEqual({ from: "rhozeland", id: "abc", t: "Just Call Me", c: "https://example.com/cover.jpg", by: "Ess B", p: "A new single", s: "just-call-me-ess-b" });
  });
  it("limits the title to 120 characters", () => {
    expect(new URL(pitchUrl({ id: "abc", title: "x".repeat(121) }, defaultHandoffForm("Pitch"))).searchParams.get("t")).toBe("x".repeat(120));
  });
  it("limits the pitch to 140 characters", () => {
    expect(new URL(pitchUrl({ id: "abc" }, { ...defaultHandoffForm(), pitch: "x".repeat(141) })).searchParams.get("p")).toBe("x".repeat(140));
  });
  it("excludes covers that are not absolute HTTPS URLs", () => {
    for (const cover_url of ["/cover.jpg", "http://example.com/cover.jpg", "//example.com/cover.jpg", "https:example.com/cover.jpg", "not a url", "javascript:alert(1)"]) {
      expect(new URL(pitchUrl({ id: "abc", cover_url }, defaultHandoffForm("Pitch"))).searchParams.has("c")).toBe(false);
    }
  });
  it("includes the optional CAD goal only when set", () => {
    expect(new URL(pitchUrl({ id: "abc" }, { ...defaultHandoffForm("Pitch"), goal: "12,500" })).searchParams.get("g")).toBe("12500");
    expect(new URL(pitchUrl({ id: "abc" }, defaultHandoffForm("Pitch"))).searchParams.has("g")).toBe(false);
  });
  it("encodes metadata and project IDs without adding unintended parameters", () => {
    const url = new URL(pitchUrl({ id: "id/123", title: "A & B?", creator_name: "Ess B + Rhozeland", slug: "a&b" }, defaultHandoffForm("Toronto & music?")));
    expect(url.pathname).toBe("/pitch");
    expect(url.searchParams.get("id")).toBe("id/123");
    expect(url.searchParams.get("t")).toBe("A & B?");
    expect(url.searchParams.get("by")).toBe("Ess B + Rhozeland");
    expect(url.searchParams.get("p")).toBe("Toronto & music?");
    expect(url.searchParams.get("s")).toBe("a&b");
  });
});
