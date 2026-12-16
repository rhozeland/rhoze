import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COVER_RATIO, COVERS, WORK_RATIO } from "./covers";

describe("cover manifest", () => {
  it("matches the file the homepage reads", () => {
    const pub = JSON.parse(readFileSync("public/covers.json", "utf8"));
    expect(pub).toEqual(COVERS);
  });
  it("keeps every cover card on one frame", () => {
    expect(COVER_RATIO).toBe("16 / 9");
    expect(WORK_RATIO).toBe("16 / 10");
    const shared = readFileSync("public/shared.css", "utf8");
    expect(shared).toContain("--rz-work-ratio: 16 / 10");
    expect(shared).toMatch(/object-fit:\s*cover/);
    expect(readFileSync("public/rz-home.css", "utf8")).toContain("--rz-cover-ratio");
    expect(readFileSync("public/rz-discover.css", "utf8")).not.toContain("scale(2.05)");
    expect(readFileSync("src/create/case-study.css", "utf8")).not.toContain("scale(2.25)");
  });
  it("uses the butcher at work as the meat shop cover", () => {
    expect(COVERS["toronto-wholesale-meats"].cover).toBe("/work/twm-cover.webp");
    expect(COVERS["toronto-wholesale-meats"].poster).toBe("/work/twm-cover.webp");
    expect(COVERS["toronto-wholesale-meats"].hero).toBe("/work/twm-cover.webp");
    expect(COVERS["toronto-wholesale-meats"].focal).toBe("50% 18%");
    expect(COVERS["runners-club"].cover).toBe("/work/runners-club-cover.webp");
    expect(COVERS["runners-club"].focal).toBe("50% 23%");
    expect(COVERS["toronto-wholesale-meats"].weak).toBeUndefined();
  });
  it("keeps weak stills and Saunoa out of the hero list", () => {
    expect(COVERS["saunoa" as keyof typeof COVERS]).toBeUndefined();
    const home = readFileSync("public/rz-home.js", "utf8");
    expect(home).toContain("cover.weak");
    expect(home).toContain("loop16x9");
  });
});
