import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ARCHIVE_ONLY, HIDDEN_PUBLIC, HIDDEN_PUBLIC_EXACT, isArchiveOnly, isHiddenPublic, isHiddenProfile, visiblePublic } from "./hidden-public";

const list = (name: string) => JSON.parse(readFileSync("public/shared.js", "utf8").match(new RegExp(name + " = (\\[[^\\]]*\\])"))![1]);
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));

describe("archive visibility", () => {
  it("hides by exact slug only, so a short slug never hides other work", () => {
    for (const slug of ["d", "lala", "fefe", "jean-collection-1e8a", "winter", "winter-blues", "rhozeland-01de", "rc-runner-s-club", "angry-mortgage-podcast-indolestic-marv", "who-runs-the-world-runner-s-club"]) {
      expect(HIDDEN_PUBLIC_EXACT).toContain(slug);
      expect(isHiddenPublic({ slug })).toBe(true);
    }
    expect(isHiddenPublic({ href: "/release/winter" })).toBe(true);
    expect(isHiddenPublic({ slug: "winter-wonderland", title: "Winter Wonderland" })).toBe(false);
    expect(isHiddenPublic({ slug: "holy-water-cozal", title: "Holy Water", artist: "Cozal, d" })).toBe(false);
    expect(isHiddenPublic({ slug: "mansa-musa-monee-fingaz", title: "Mansa Musa" })).toBe(false);
  });
  it("shows no Young $teelo, RC or weak-cover entry on any public list", () => {
    const rows = read("public/portfolio-projects.json");
    expect(rows.some((r: any) => /teelo/i.test(JSON.stringify(r)) || r.slug === "rc-runner-s-club")).toBe(false);
    expect(isHiddenPublic({ artist: "YOUNG $TEELO" })).toBe(true);
    const open = visiblePublic(rows) as any[];
    expect(open.some((r) => HIDDEN_PUBLIC_EXACT.includes(r.slug))).toBe(false);
    expect(open.some((r) => /hqdefault|sddefault|\/0\.jpg|\.gif$/i.test(r.image))).toBe(false);
    for (const file of ["discover.html", "public/discover.html", "public/discover/index.html"]) {
      const html = readFileSync(file, "utf8");
      expect(/teelo/i.test(html)).toBe(false);
      for (const slug of HIDDEN_PUBLIC_EXACT) expect(html.includes(`href="/project/${slug}"`)).toBe(false);
    }
    expect(read("public/home-projects.json").some((r: any) => HIDDEN_PUBLIC_EXACT.includes(String(r.href).split("/").pop()))).toBe(false);
  });
  it("hides sample and email-named profiles", () => {
    expect(isHiddenProfile("Maya Ellis (sample)")).toBe(true);
    expect(isHiddenProfile("brandybelt@gmail.com")).toBe(true);
    expect(isHiddenProfile("Cozal")).toBe(false);
  });
  it("keeps archive-only work out of home, hero and flagship spots, whatever the letter case", () => {
    expect(isArchiveOnly({ title: "Welcome to Toronto Academy of EMC" })).toBe(true);
    expect(isArchiveOnly({ artist: "YOUNG $TEELO" })).toBe(true);
    expect(isArchiveOnly({ artist: "Indoléstic, MARV" })).toBe(true);
    expect(isArchiveOnly({ title: "Solstalgia Mall" })).toBe(false);
    expect(isArchiveOnly({ title: "Flaundy" })).toBe(true);
    expect(isArchiveOnly({ title: "Summer Daydream" })).toBe(true);
    expect(isArchiveOnly({ title: "Mansa Musa", slug: "mansa-musa-monee-fingaz" })).toBe(false);
    const flagship = read("public/case-studies.json").caseStudies;
    expect(flagship.length).toBeGreaterThan(8);
    expect(flagship.some((c: any) => isArchiveOnly(c))).toBe(false);
    expect(read("public/home-projects.json").some((r: any) => /teelo/i.test(JSON.stringify(r)))).toBe(false);
  });
  it("matches the lists used by the static pages", () => {
    expect(list("RZ_HIDDEN_PUBLIC")).toEqual(HIDDEN_PUBLIC);
    expect(list("RZ_HIDDEN_PUBLIC_EXACT")).toEqual(HIDDEN_PUBLIC_EXACT);
    expect(list("RZ_ARCHIVE_ONLY")).toEqual(ARCHIVE_ONLY);
  });
});
