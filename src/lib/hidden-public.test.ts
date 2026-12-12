import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ARCHIVE_ONLY, HIDDEN_PUBLIC, isArchiveOnly, isHiddenPublic, visiblePublic } from "./hidden-public";

const list = (name: string) => JSON.parse(readFileSync("public/shared.js", "utf8").match(new RegExp(name + " = (\\[[^\\]]*\\])"))![1]);
const read = (file: string) => JSON.parse(readFileSync(file, "utf8"));

describe("archive visibility", () => {
  it("shows every real project in the archive, Toronto Academy of EMC and Young $teelo included", () => {
    const rows = read("public/portfolio-projects.json");
    expect(visiblePublic(rows)).toHaveLength(rows.length);
    expect(isHiddenPublic({ title: "Welcome to Toronto Academy of EMC" })).toBe(false);
    for (const slug of ["welcome-to-toronto-academy-of-emc-toronto-emc", "u-outta-know-young-teelo", "sofina-young-teelo", "photoshoot-young-teelo", "my-love-young-teelo", "angry-mortgage-podcast-indolestic-marv"])
      expect(rows.some((r: any) => r.slug === slug)).toBe(true);
  });
  it("keeps archive-only work out of home, hero and flagship spots, whatever the letter case", () => {
    expect(isArchiveOnly({ title: "Welcome to Toronto Academy of EMC" })).toBe(true);
    expect(isArchiveOnly({ artist: "YOUNG $TEELO" })).toBe(true);
    expect(isArchiveOnly({ artist: "Indoléstic, MARV" })).toBe(true);
    expect(isArchiveOnly({ title: "Solstalgia" })).toBe(true);
    expect(isArchiveOnly({ title: "Mansa Musa", slug: "mansa-musa-monee-fingaz" })).toBe(false);
    const flagship = read("public/case-studies.json").caseStudies;
    expect(flagship).toHaveLength(8);
    expect(flagship.some((c: any) => isArchiveOnly(c))).toBe(false);
    expect(read("public/home-projects.json").some((r: any) => /teelo/i.test(JSON.stringify(r)))).toBe(false);
  });
  it("matches the lists used by the static pages", () => {
    expect(list("RZ_HIDDEN_PUBLIC")).toEqual(HIDDEN_PUBLIC);
    expect(list("RZ_ARCHIVE_ONLY")).toEqual(ARCHIVE_ONLY);
  });
});
