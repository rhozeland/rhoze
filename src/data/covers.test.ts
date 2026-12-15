import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COVER_RATIO, COVERS } from "./covers";

describe("cover manifest", () => {
  it("matches the file the homepage reads", () => {
    const pub = JSON.parse(readFileSync("public/covers.json", "utf8"));
    expect(pub).toEqual(COVERS);
  });
  it("keeps every cover card on one frame", () => {
    expect(COVER_RATIO).toBe("16 / 9");
    for (const file of ["public/shared.css", "public/rz-home.css", "src/create/case-study.css"]) {
      const css = readFileSync(file, "utf8");
      expect(css).toContain("--rz-cover-ratio");
      expect(css).toMatch(/object-fit:\s*cover/);
    }
  });
  it("uses the butcher at work as the meat shop cover", () => {
    expect(COVERS["toronto-wholesale-meats"].poster).toBe("/covers/toronto-wholesale-meats.jpg");
    expect(COVERS["toronto-wholesale-meats"].fit).toBeUndefined();
  });
});
