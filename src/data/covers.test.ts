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
  it("keeps the Runner's Club card on the outdoor 16:9 still and leaves the meat shop off the public list", () => {
    expect(COVERS["toronto-wholesale-meats" as keyof typeof COVERS]).toBeUndefined();
    // The red portrait crop is gone. Cards use the outdoor still that matches the loop.
    expect(COVERS["runners-club"].cover).toBeUndefined();
    expect(COVERS["runners-club"].hero).toBe("/covers/runners-club-16x9.webp");
    // The Sefra header plays the verified local loop, not a YouTube frame that can cover the still.
    expect(COVERS["sefra-cozal"].loop16x9).toBe("/covers/sefra-cozal-16x9.mp4");
    // Holy Water now carries the orchard loop, so the project header is real footage.
    expect(COVERS["holy-water-cozal"].loop16x9).toBe("/covers/holy-water-cozal-16x9.mp4");
    // Liquid-wall portrait. The full head stays in the card and the face stays centred.
    expect(COVERS["holy-water-cozal"].focal).toBe("50% 34%");
    expect(COVERS["sefra-cozal"].focal).toBe("50% 42%");
    expect(COVERS["semiah-after-the-night-ends"].hero).toBe("/covers/semiah-after-the-night-ends-16x9.webp");
    // Cafe stays on the full-face still. The recipe hover clip is title cards.
    expect(COVERS["cafe-drambuie"].focal).toBe("72% 40%");
    expect(COVERS["cafe-drambuie"].loop).toBeUndefined();
    expect(COVERS["recess"].focal).toBe("50% 50%");
  });
  it("opens the homepage on one film and a standout grid, with no reel", () => {
    const home = readFileSync("index.html", "utf8");
    expect(home).toContain("data-hero-film");
    expect(home).toContain("Make the");
    expect(home).toContain("Stages, crowds and campaigns, cut in Toronto.");
    expect(home).toContain("/covers/jsal-rising-phoenix-stage.mp4");
    expect(home).toContain("Rising Phoenix · JSAL");
    // The lower hero still uses the composed Holy Water portrait, not the orchard close-up.
    expect(home).toContain("/covers/holy-water-cozal-16x9.webp");
    expect(home).not.toContain("/covers/holy-water-hero.webp");
    // Headline and subline must not repeat the same list of formats.
    expect(home).not.toContain("Films, stills and live shows");
    expect(home).not.toContain("Films, events and artist pictures");
    expect(home).not.toContain("hero-reel");
    expect(home).not.toContain("hero-intro");
    expect(home).not.toContain("launches culture");
    expect(home).toContain('href="/project/jsal-rising-phoenix"');
  });
  it("keeps weak stills and Saunoa out of the hero list", () => {
    expect(COVERS["saunoa" as keyof typeof COVERS]).toBeUndefined();
    const home = readFileSync("public/rz-home.js", "utf8");
    expect(home).toContain("cover.weak");
    expect(home).toContain("loop16x9");
  });
});
