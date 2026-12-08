import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { HIDDEN_PUBLIC, isHiddenPublic, visiblePublic } from "./hidden-public";

describe("public exclusion list", () => {
  it("hides Toronto Academy of EMC by name or slug, whatever the letter case", () => {
    expect(isHiddenPublic({ title: "Welcome to Toronto Academy of EMC" })).toBe(true);
    expect(isHiddenPublic("/project/welcome-to-TORONTO-ACADEMY-OF-EMC-toronto-emc")).toBe(true);
    expect(isHiddenPublic({ title: "Mansa Musa", slug: "mansa-musa-monee-fingaz" })).toBe(false);
  });
  it("filters lists without touching other entries", () => {
    const rows = [{ slug: "welcome-to-toronto-academy-of-emc-toronto-emc" }, { slug: "sefra-cozal" }];
    expect(visiblePublic(rows)).toEqual([{ slug: "sefra-cozal" }]);
  });
  it("matches the list used by the static pages", () => {
    const js = readFileSync("public/shared.js", "utf8");
    const list = JSON.parse(js.match(/RZ_HIDDEN_PUBLIC = (\[[^\]]*\])/)![1]);
    expect(list).toEqual(HIDDEN_PUBLIC);
  });
  it("leaves the committed project records in place", () => {
    for (const file of ["public/home-projects.json", "public/portfolio-projects.json"])
      expect(JSON.parse(readFileSync(file, "utf8")).some((r: any) => isHiddenPublic(r))).toBe(true);
  });
});
