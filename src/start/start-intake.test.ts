import { describe, expect, it } from "vitest";
import { BUDGETS, EMPTY, REVIEW, SLIDES, TYPES, briefMessage, briefPitchUrl, briefSchema, prefillFrom, readLink, readSaved, resumeSlide, slideErrors, slideIndex, stepErrors } from "./start-intake";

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
  it("prefills type and reference from a case study", () => {
    const d = prefillFrom({ slug: "sefra-cozal", title: "Sefra", client: "Cozal", discipline: ["Music video"], palette: { name: "Ember", stops: [] } }, EMPTY);
    expect(d).toMatchObject({ ref: "sefra-cozal", type: "Music video", references: ["sefra-cozal"] });
    expect("palette" in d).toBe(false);
    expect(prefillFrom(undefined, EMPTY)).toEqual(EMPTY);
  });
  it("hands the brief to RhozeOS without putting the email in the link", () => {
    const url = new URL(briefPitchUrl("https://app.rhozeland.com", { ...full, budget: "1-5k", references: ["sefra-cozal"], ref: "sefra-cozal" }));
    expect(url.origin + url.pathname).toBe("https://app.rhozeland.com/pitch");
    expect(url.searchParams.get("from")).toBe("rhozeland");
    expect(url.searchParams.get("who")).toBe("artist");
    expect(url.searchParams.get("by")).toBe("Ada");
    expect(url.searchParams.get("t")).toBe("A night drive film");
    expect(url.searchParams.get("type")).toBe("Music video");
    expect(url.searchParams.get("like")).toBe("sefra-cozal");
    expect(url.searchParams.has("vibe")).toBe(false);
    expect(url.search).not.toContain("ada@example.com");
  });
  it("writes a summary without empty lines or invented details", () => {
    const b = briefSchema.parse({ ...full, budget: undefined, links: [], references: [], images: [] });
    expect(briefMessage(b)).toBe("Brief from Ada (Artist)\nProject: Music video\nIdea: A night drive film\nTimeline: Flexible");
    const withFiles = briefSchema.parse({ ...full, budget: undefined, links: ["https://example.com/a"], references: ["sefra-cozal"], images: ["path/a.jpg"] });
    expect(briefMessage(withFiles, { "sefra-cozal": "Sefra" })).toBe("Brief from Ada (Artist)\nProject: Music video\nIdea: A night drive film\nTimeline: Flexible\nMore like: Sefra\nReference links:\n- https://example.com/a\nImages: 1 attached");
    expect(briefMessage(withFiles)).not.toMatch(/SmartBoard|Vibe/);
  });
  it("asks one question per slide across the five parts and ends on review", () => {
    expect(SLIDES.map((s) => s.key)).toEqual(["who", "name", "email", "type", "idea", "timeline", "budget", "references", "links", "images", "review"]);
    expect([...new Set(SLIDES.map((s) => s.part))]).toEqual([0, 1, 2, 3, 4]);
    expect(SLIDES.filter((s) => "auto" in s).map((s) => s.key)).toEqual(["who", "type", "timeline", "budget"]);
  });
  it("blocks only the slide whose own answer is missing; optional slides never block", () => {
    expect(slideErrors(slideIndex("name"), EMPTY)).toEqual({ name: "Add your name." });
    expect(slideErrors(slideIndex("name"), { ...EMPTY, name: "Ada" })).toEqual({});
    for (const key of ["budget", "references", "links", "images", "review"] as const) expect(slideErrors(slideIndex(key), EMPTY)).toEqual({});
  });
  it("resumes a refresh on the saved slide, but never past an unanswered question", () => {
    const saved = readSaved(JSON.stringify({ draft: full, slide: slideIndex("links") }));
    expect(saved).toEqual({ draft: full, slide: slideIndex("links") });
    expect(resumeSlide(REVIEW, who)).toBe(slideIndex("type"));
    expect(resumeSlide(99, full)).toBe(REVIEW);
    expect(readSaved("not json")).toEqual({ draft: EMPTY, slide: 0 });
    expect(readSaved(JSON.stringify({ draft: { name: 5, links: "x" }, slide: 4 }))).toEqual({ draft: EMPTY, slide: 0 });
  });
});
