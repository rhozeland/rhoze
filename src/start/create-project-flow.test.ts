import { describe, expect, it } from "vitest";
import { CALL_LINE, CATEGORIES, EMPTY, HIRE_BUTTON, SKIP_LINE, applyIntent, briefMessage, publicAnswers, publicRole, readSaved, stepErrors, stepsFor, type Role } from "./create-project-flow";

const role = (over: Partial<Role> = {}): Role => ({
  id: "1", title: "Editor", count: "1", timing: "Two days", amount: "450", currency: "CAD", rateUnit: "per day",
  discuss: false, location: "Remote", responsibilities: "Cut the film", skills: "", ...over,
});

describe("create project flow", () => {
  it("uses the cohort categories and nothing extra", () => {
    expect([...CATEGORIES]).toEqual(["Music", "Film & Video", "Art & Design", "Fashion", "Brand campaigns"]);
  });
  it("keeps hire private, skips publishing review, and drops credit wording", () => {
    const hire = applyIntent(EMPTY, "hire");
    expect(hire.visibility).toBe("private");
    expect(hire.estimateHelp).toBe(true);
    expect(stepsFor(hire)).toEqual(["idea", "details", "conversation", "confirm"]);
    expect(stepsFor({ ...EMPTY, intent: "create", visibility: "public" })).toEqual(["idea", "details", "conversation", "review", "confirm"]);
    expect(stepsFor({ ...EMPTY, intent: "create" })).not.toContain("team");
    expect(`${CALL_LINE} ${SKIP_LINE} ${HIRE_BUTTON}`.toLowerCase()).not.toContain("credit");
    expect(HIRE_BUTTON).toBe("Send brief to Rhozeland");
  });
  it("requires a name and a description on the idea step", () => {
    expect(stepErrors("idea", EMPTY).title).toBeTruthy();
    expect(stepErrors("idea", { ...EMPTY, title: "Night Drive", making: "A night film.", referenceLink: "not-a-link" })).toEqual({});
  });
  it("lets the budget step continue without the removed fields", () => {
    expect(stepErrors("details", applyIntent(EMPTY, "hire"))).toEqual({});
    expect(stepErrors("details", { ...EMPTY, intent: "create" })).toEqual({});
  });
  it("strips compensation from the public role", () => {
    expect(publicRole(role())).toEqual({ name: "Editor", count: 1, location: "Remote", timing: "Two days", description: "Cut the film", requirements: "" });
    expect(JSON.stringify(publicAnswers({ ...EMPTY, intent: "create", visibility: "public", title: "Night Drive", making: "A film", roles: [role()] }))).not.toContain("450");
  });
  it("resumes a saved draft and drops unknown categories", () => {
    const saved = readSaved(JSON.stringify({ draft: { intent: "create", title: "Night Drive", categories: ["Music", "Events"] }, index: 2 }));
    expect(saved.draft.categories).toEqual(["Music"]);
    expect(saved.index).toBe(0);
    expect(readSaved("nope").index).toBe(0);
    const pastTeam = readSaved(JSON.stringify({ draft: { intent: "create", title: "Night Drive", making: "A night film." }, index: 3 }));
    expect(stepsFor(pastTeam.draft)).toEqual(["idea", "details", "conversation", "confirm"]);
    expect(pastTeam.index).toBe(2);
    const current = readSaved(JSON.stringify({ flow: 2, draft: { intent: "create", title: "Night Drive", making: "A night film." }, index: 2 }));
    expect(current.index).toBe(2);
  });
  it("writes a team summary without an em dash", () => {
    const msg = briefMessage({ ...applyIntent(EMPTY, "hire"), title: "Night Drive", making: "A film" }, "ada@example.com");
    expect(msg).toContain("discuss hiring Rhozeland");
    expect(msg).not.toContain("\u2014");
    expect(msg.toLowerCase()).not.toContain("studio");
  });
});
