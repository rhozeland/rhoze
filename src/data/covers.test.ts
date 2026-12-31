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
  it("opens the homepage on the Virtual Studio, then a films row", () => {
    const home = readFileSync("index.html", "utf8");
    const work = readFileSync("public/home-work.js", "utf8");
    const heroJs = readFileSync("public/studio-hero.js", "utf8");
    const heroCss = readFileSync("public/studio-hero.css", "utf8");
    // First screen is the studio. The lobby still paints before the game iframe.
    expect(home).toContain('id="studio"');
    expect(home).toContain("/home/studio-lobby.webp");
    expect(home).toContain("/home/studio-lobby-m.webp");
    expect(home).toContain("studio-frame-mount");
    expect(heroJs).toContain('frame.title = "Rhozeland Virtual Studio"');
    expect(heroJs).toContain("fullscreen; autoplay; xr-spatial-tracking; gyroscope; accelerometer");
    // The ready listener is registered before the iframe is created.
    expect(heroJs.indexOf('addEventListener("message"')).toBeLessThan(heroJs.indexOf("document.createElement(\"iframe\")"));
    expect(home).toContain("Toronto content house. Walk in.");
    expect(home).toContain("Enter the studio");
    expect(home).toContain('href="/play"');
    expect(home).toContain("Start a project");
    expect(home).toContain("Tap to look around");
    expect(home).not.toContain("studio-tap");
    expect(heroJs).toContain("enableLook");
    expect(home).not.toContain('id="cinema"');
    expect(home).not.toContain('id="scrubber"');
    expect(heroJs).toContain("https://rhozeland-play.b-cdn.net/?mode=hero");
    expect(heroJs).toContain("rhoze-play-ready");
    expect(heroJs).toContain("rhoze-play-visibility");
    expect(heroJs).toContain("IntersectionObserver");
    expect(heroJs).not.toContain("rhozeland.com/play");
    expect(heroJs).toContain("8000");
    expect(heroJs).toContain("prefers-reduced-motion");
    expect(heroCss).toContain("pointer-events: none");
    expect(heroCss).toContain("touch-action: pan-y");
    expect(heroCss).toContain("min-height: 44px");
    const reelCss = readFileSync("public/hero-stage.css", "utf8");
    // Right-side nav controls share a frosted pill so the account icon stays readable over the studio.
    expect(reelCss).toContain("html.rz-paper header.site-nav.rz-hd .rz-hd-right");
    expect(reelCss).toContain("html.rz-paper.rz-reel-over header.site-nav.rz-hd .rz-brand");
    expect(reelCss).toContain("background: rgba(255, 255, 255, 0.92) !important;");
    // Artist tiles: Carina, Cozal, Ess B, Fingaz, then Angels. No slider chrome.
    const carinaAt = work.indexOf("lucky-charm-carina");
    const sefraAt = work.indexOf("sefra-cozal");
    const essAt = work.indexOf("just-call-me-ess-b");
    const fingazAt = work.indexOf("perfection-monee-fingaz");
    const angelsAt = work.indexOf("angels-in-the-snow-cozal");
    expect(carinaAt).toBeGreaterThan(-1);
    expect(sefraAt).toBeGreaterThan(carinaAt);
    expect(essAt).toBeGreaterThan(sefraAt);
    expect(fingazAt).toBeGreaterThan(essAt);
    expect(angelsAt).toBeGreaterThan(fingazAt);
    expect(work).toContain("/covers/sefra-cozal-16x9.webp");
    expect(work).toContain("objectPosition");
    expect(work).not.toContain("solstalgia-mall");
    expect(work).not.toContain("The Rhoze Podcast");
    expect(work).not.toContain("jsal-rising-phoenix");
    const workCss = readFileSync("public/home-work.css", "utf8");
    // Small tiles keep a portrait crop. Stills and loops both cover the tile so no dark bars show.
    expect(workCss).toContain("aspect-ratio: 4 / 5");
    expect(workCss).toContain(".home-tile img,\n.home-tile video { object-fit: cover; }");
    expect(workCss).not.toContain(".home-tile video {\n  object-fit: contain;");
    expect(work).toContain('loopPos: "50% 42%"');
    expect(work).toContain('loopPos: "44% 42%"');
    expect(work).toContain('loopPos: "16% 40%"');
    // The fullscreen player still letterboxes the film itself.
    expect(workCss).toContain("object-fit: contain");
    // Dark review hides the pale wash that otherwise shows as gray bands around the footer.
    expect(readFileSync("public/hero-stage.css", "utf8")).toContain("html.dark.rz-paper body::before");
    expect(workCss).toContain("scroll-snap-type: x mandatory");
    expect(home).toContain('class="home-player-close"');
    expect(workCss).toContain(".home-player-close");
    expect(work).toContain('e.key === "Escape"');
    expect(home).toContain('id="work"');
    expect(home).toContain('id="home-tiles"');
    expect(home).not.toContain("Move through the films.");
    expect(home).not.toContain("home-stage");
    expect(home).not.toContain("home-thumbs");
    expect(home).not.toContain("home-cats");
    // Phone homepage bar is a solid strip, with content starting under it.
    expect(heroCss).toContain("Phone homepage bar");
    expect(heroCss).toContain("padding-top: calc(52px + env(safe-area-inset-top))");
    expect(home).not.toContain('id="index"');
    expect(home).not.toContain("Work by name.");
    expect(home).not.toContain("What we make");
    expect(home).not.toContain("Visit the house");
    expect(home).not.toContain("Solstalgia Mall");
    expect(home).not.toContain("Indoléstic");
    expect(home).not.toContain("ROI");
    expect(home.toLowerCase()).not.toContain("music video");
    expect(readFileSync("public/portfolio-projects.json", "utf8")).toContain("angels-in-the-snow-cozal");
    expect(readFileSync("public/portfolio-projects.json", "utf8")).toContain("perfection-monee-fingaz-1cuzzmn");
    expect(readFileSync("src/create/case-study.ts", "utf8")).toContain("VgO4GVnQhhI");
    expect(readFileSync("src/create/case-study.ts", "utf8")).toContain("QBHdCtYxSLM");
    expect(home).not.toContain("rz-picks-grid");
    expect(home).not.toContain("toronto-blockchain-week");
    expect(home).toContain('href="/waitlist"');
    expect(home).not.toContain("Make the");
    expect(home).not.toContain("hero-intro");
    expect(home).not.toContain("launches culture");
    // The old Play card stays off. Enter the studio opens /play full screen.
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
