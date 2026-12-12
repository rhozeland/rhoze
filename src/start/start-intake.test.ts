import { describe, expect, it } from "vitest";
import { BUDGETS, EMPTY, TYPES, briefMessage, briefSchema, prefillFrom, readLink, stepErrors } from "./start-intake";

const who = { ...EMPTY, who: "artist", name: "Ada", email: "ada@example.com" };
const full = { ...who, type: "Music video", idea: "A night drive film", timeline: "Flexible" };

describe("work-with-us brief", () => {
  it("offers exactly the owner's project types and budget ranges", () => {
    expect(TYPES).toEqual(["Music video", "Release", "Brand content", "Event coverage", "Artist development", "Other"]);
    expect(BUDGETS).toEqual(["Under 1k", "1-5k", "5-15k", "15k+", "Not sure"]);
  });
  it("needs Artist or Brand, a name and a real email before step two", () => {
    expect(Object.keys(stepErrors(0, EMPTY)).sort()).toEqual(["email", "name", "who"]);
    expect(stepErrors(0, { ...who, email: "not-an-email" }).email).toBeTruthy();
    expect(stepErrors(0, who)).toEqual({});
  });
  it("needs a type, a one-line idea and a timeline; budget stays optional", () => {
    expect(Object.keys(stepErrors(1, who)).sort()).toEqual(["idea", "timeline", "type"]);
    expect(stepErrors(1, full)).toEqual({});
    expect(stepErrors(1, { ...full, idea: "x".repeat(201) }).idea).toBeTruthy();
  });
  it("accepts only web links as references and names the source", () => {
    expect(readLink("javascript:alert(1)")).toBeNull();
    expect(readLink("not a link")).toBeNull();
    expect(readLink("https://youtu.be/WLpDRh8JsxY")).toMatchObject({ kind: "youtube", thumb: "https://i.ytimg.com/vi/WLpDRh8JsxY/hqdefault.jpg" });
    expect(readLink("https://www.instagram.com/p/abc/")?.kind).toBe("instagram");
    expect(readLink("https://pin.it/abc")?.kind).toBe("pinterest");
    expect(readLink("https://example.com/board")).toMatchObject({ kind: "link", label: "example.com" });
  });
  it("prefills type, palette and reference from a case study", () => {
    const d = prefillFrom({ slug: "sefra-cozal", title: "Sefra", client: "Cozal", discipline: ["Music video"], palette: { name: "Ember", stops: [] } }, EMPTY);
    expect(d).toMatchObject({ ref: "sefra-cozal", type: "Music video", palette: "ember", references: ["sefra-cozal"] });
    expect(prefillFrom(undefined, EMPTY)).toEqual(EMPTY);
  });
  it("writes a summary without empty lines or invented details", () => {
    const b = briefSchema.parse({ ...full, budget: undefined, palette: undefined, links: [], references: [], images: [] });
    expect(briefMessage(b)).toBe("Brief from Ada (Artist)\nProject: Music video\nIdea: A night drive film\nTimeline: Flexible");
  });
});
