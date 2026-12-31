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
    // Sefra keeps the shelter still from Cozal's Sefra film. The night-drive loop belongs to Angels in the Snow.
    expect(COVERS["sefra-cozal"].poster).toBe("/covers/sefra-cozal.webp");
    expect(COVERS["sefra-cozal"].hero).toBe("/covers/sefra-cozal-16x9.webp");
    expect(COVERS["sefra-cozal"].hero).not.toContain("sefra-night-drive");
    // Work cards sit in a 16:9 frame, so they take the hero still and leave the taller poster uncropped.
    expect(readFileSync("public/shared.js", "utf8")).toContain("cover.hero || cover.poster");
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
  it("opens the homepage on the Concept B reel and a work index", () => {
    const home = readFileSync("index.html", "utf8");
    // First screen is one cinema chapter, with a numbered scrubber and both homepage actions.
    expect(home).toContain('id="cinema"');
    expect(home).toContain('id="scrubber"');
    expect(home).toContain("Start a project");
    expect(home).toContain('href="#work"');
    expect(home).toContain("/home/concept-b/sefra-night-drive.webp");
    expect(home).toContain("/home/concept-b/sefra-night-drive-m.webp");
    // The opening chapter is Angels in the Snow, not the old Sefra label.
    expect(home).toContain("Angels in the Snow");
    expect(home).toContain('href="/project/angels-in-the-snow-cozal"');
    // Phone crop stays on the windshield and wheel, not the rejected ear close-up.
    expect(home).toContain("windshield, city lights and hands on the wheel");
    const reelCss = readFileSync("public/hero-stage.css", "utf8");
    // Phone scrubber keeps chapter names and 44px tap targets.
    expect(reelCss).toContain("min-height: 44px");
    expect(reelCss).not.toMatch(/@media \(max-width: 900px\)[\s\S]*\.scrub-name \{ display: none; \}/);
    // Right-side nav controls share a frosted pill so the account icon stays readable over the film.
    expect(reelCss).toContain("html.rz-paper header.site-nav.rz-hd .rz-hd-right");
    // Desktop brand over the film uses the same frost, so the wordmark is never pale type on a clear bar.
    expect(reelCss).toContain("html.rz-paper.rz-reel-over header.site-nav.rz-hd .rz-brand");
    expect(reelCss).toContain("background: rgba(255, 255, 255, 0.92) !important;");
    // Index numbers stay readable on paper.
    expect(reelCss).toContain("color: rgba(35, 31, 32, 0.72);");
    expect(home).toContain("/home/final/perfection.webp");
    expect(home).toContain('href="/project/perfection-monee-fingaz-1cuzzmn"');
    expect(home).toContain("/home/concept-b/rising-phoenix.webp");
    expect(home).toContain("/home/concept-b/rising-phoenix-m.webp");
    expect(home).toContain("/home/final/runners-club-m.webp");
    expect(home).toContain("/home/concept-b/just-call-me-m.webp");
    // The rejected short JSAL stage files stay off the homepage.
    expect(home).not.toContain("rising-phoenix-stage");
    // Night-drive footage is Angels in the Snow, never the Rhoze app pitch.
    expect(home).not.toContain("Cozal: Live Run");
    expect(home).toContain('href="/project/jsal-rising-phoenix"');
    expect(home).toContain('href="/project/runners-club"');
    expect(home).toContain("/home/final/runners-club.mp4");
    expect(home).toContain('href="/project/just-call-me-ess-b"');
    // The rejected short JSAL loop stays off the homepage.
    expect(home).not.toContain("/covers/jsal-rising-phoenix-stage.mp4");
    expect(home).toContain("Gold campaign portrait and live show film with JSAL.");
    // The name list and photo grid give way to the portfolio browser. Crypto stays off this page.
    expect(home).toContain('id="work"');
    expect(home).not.toContain('id="index"');
    expect(home).not.toContain("Work by name.");
    expect(home).not.toContain("What we make");
    expect(home).toContain("Visit the house");
    expect(readFileSync("public/portfolio-projects.json", "utf8")).toContain("angels-in-the-snow-cozal");
    expect(readFileSync("public/portfolio-projects.json", "utf8")).toContain("perfection-monee-fingaz-1cuzzmn");
    expect(readFileSync("src/create/case-study.ts", "utf8")).toContain("VgO4GVnQhhI");
    expect(readFileSync("src/create/case-study.ts", "utf8")).toContain("QBHdCtYxSLM");
    expect(home).not.toContain("rz-picks-grid");
    expect(home).not.toContain("toronto-blockchain-week");
    expect(home).toContain('href="/waitlist"');
    expect(home).toContain("Q1 2027 Rhozeland event");
    expect(home).not.toContain("Make the");
    expect(home).not.toContain("hero-intro");
    expect(home).not.toContain("launches culture");
    // Homepage carries no Play card. /play stays reachable from the menu and footer.
    expect(home).not.toContain('id="play-slot"');
    expect(home).not.toContain('id="play-entry-root"');
    expect(home).not.toContain("Walk the house");
    expect(readFileSync("src/homepage-workspace-main.tsx", "utf8")).not.toContain("play-entry-main");
    expect(readFileSync("public/shared.js", "utf8")).toContain("['play', 'Play', '/play', false]");
    expect(readFileSync("public/shared.js", "utf8")).toContain('<a href="/play">Play</a>');
    expect(readFileSync("src/components/SiteNav.tsx", "utf8")).toContain('href="/play"');
    // Release and project pages keep the dark review URL, then paint an ink ground under light type.
    expect(readFileSync("src/components/SiteNav.tsx", "utf8")).toContain("reviewDark");
    expect(readFileSync("public/shared.js", "utf8")).toContain("document.documentElement.classList.toggle('dark', reviewDark)");
    expect(readFileSync("src/create/project-paper.css", "utf8")).toContain("html.dark .rz-flow.rz-release-view");
    expect(readFileSync("public/rz-fx.css", "utf8")).toContain("html.dark canvas.spectrum-bg");
    expect(readFileSync("public/site-nav.css", "utf8")).toContain("html.dark.release-mode header.site-nav.rz-hd.is-stuck::before");
    expect(readFileSync("src/components/SiteFooter.tsx", "utf8")).toContain('href="/play"');
    expect(home).not.toContain("/home/concept-b/cafe-drambuie.mp4");
    // Homepage stills skip the crowd frame with hand signs.
    expect(home).not.toContain("/covers/house-of-horror-2026-16x9.webp");
  });
  it("keeps weak stills and Saunoa out of the hero list", () => {
    expect(COVERS["saunoa" as keyof typeof COVERS]).toBeUndefined();
    const home = readFileSync("public/rz-home.js", "utf8");
    expect(home).toContain("cover.weak");
    expect(home).toContain("loop16x9");
  });
});
