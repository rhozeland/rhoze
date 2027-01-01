import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import sharp from "sharp";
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
    // Sefra keeps the shelter still from Cozal's Sefra film. Angels keeps its own still, not the night-drive clip.
    expect(COVERS["sefra-cozal"].poster).toBe("/covers/sefra-cozal.webp");
    expect(COVERS["sefra-cozal"].hero).toBe("/covers/sefra-cozal-16x9.webp");
    expect(COVERS["sefra-cozal"].hero).not.toContain("sefra-night-drive");
    expect(COVERS["angels-in-the-snow-cozal"].loop).toBeUndefined();
    expect(COVERS["angels-in-the-snow-cozal"].hero).toBe("/covers/angels-in-the-snow-cozal-16x9.webp");
    // Work cards sit in a 16:9 frame, so they take the hero still and leave the taller poster uncropped.
    expect(readFileSync("public/shared.js", "utf8")).toContain("cover.hero || cover.poster");
    // Holy Water now carries the orchard loop, so the project header is real footage.
    expect(COVERS["holy-water-cozal"].loop16x9).toBe("/covers/holy-water-cozal-16x9.mp4");
    // Liquid-wall portrait. The full head stays in the card and the face stays centred.
    expect(COVERS["holy-water-cozal"].focal).toBe("50% 34%");
    expect(COVERS["sefra-cozal"].focal).toBe("50% 32%");
    // Runner's Club homepage card uses the portrait sprint so both faces stay in the 4:5 tile.
    expect(COVERS["runners-club"].poster).toBe("/covers/runners-club.webp");
    expect(readFileSync("public/home-work.js", "utf8")).toContain('poster: "/covers/runners-club.webp"');
    // eBay Live homepage card uses the portrait Pikachu still so the holo fills the 4:5 tile.
    expect(COVERS["ebay-live"].poster).toBe("/covers/ebay-live.webp");
    expect(COVERS["ebay-live"].hero).toBe("/covers/ebay-live-16x9.webp");
    expect(readFileSync("public/home-work.js", "utf8")).toContain('poster: "/covers/ebay-live.webp"');
    expect(COVERS["semiah-after-the-night-ends"].hero).toBe("/covers/semiah-after-the-night-ends-16x9.webp");
    // Cafe stays on the full-face still. The recipe hover clip is title cards.
    expect(COVERS["cafe-drambuie"].focal).toBe("72% 40%");
    expect(COVERS["cafe-drambuie"].loop).toBeUndefined();
    expect(COVERS["recess"].focal).toBe("50% 50%");
  });
  it("opens the homepage on the Virtual Studio, then the portfolio carousel", () => {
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
    // Carousel order: Carina, Cozal, Ess B, Fingaz, then the wider portfolio. Angels stays later. Rising Phoenix is not first.
    const carinaAt = work.indexOf("lucky-charm-carina");
    const sefraAt = work.indexOf("sefra-cozal");
    const essAt = work.indexOf("just-call-me-ess-b");
    const fingazAt = work.indexOf("perfection-monee-fingaz");
    const runnersAt = work.indexOf("runners-club");
    const phoenixAt = work.indexOf("jsal-rising-phoenix");
    const angelsAt = work.indexOf("angels-in-the-snow-cozal");
    expect(carinaAt).toBeGreaterThan(-1);
    expect(sefraAt).toBeGreaterThan(carinaAt);
    expect(essAt).toBeGreaterThan(sefraAt);
    expect(fingazAt).toBeGreaterThan(essAt);
    expect(runnersAt).toBeGreaterThan(fingazAt);
    expect(phoenixAt).toBeGreaterThan(runnersAt);
    expect(angelsAt).toBeGreaterThan(phoenixAt);
    expect(work).toContain("/covers/sefra-cozal-16x9.webp");
    // Homepage hover uses the shelter loop so Sefra's face does not fill the card.
    expect(work).toContain("/covers/sefra-shelter-16x9.mp4");
    expect(work).toContain("/project/");
    expect(work).not.toContain("sefra-night-drive");
    expect(work).not.toContain("solstalgia-mall");
    expect(work).not.toContain("The Rhoze Podcast");
    expect(home).toContain('href="/work"');
    expect(home).toContain("See all work");
    expect(home).toContain("What are we making?");
    expect(home).toContain('id="studio-card"');
    expect(home).not.toContain('id="studio-account"');
    // Sign in lives on the glass card. The hero row keeps only Enter the studio.
    const heroActions = home.slice(home.indexOf('class="studio-actions"'), home.indexOf('class="studio-actions"') + 280);
    expect(heroActions).toContain("Enter the studio");
    expect(heroActions).not.toContain("Sign in");
    expect(heroJs).toContain("rz-hero-card");
    expect(heroJs).toContain("Welcome back, ");
    expect(heroJs).toContain("Rhoze points");
    expect(heroJs).toContain('href="/dashboard"');
    expect(heroCss).toContain("rgba(244, 246, 247, 0.82)");
    const workCss = readFileSync("public/home-work.css", "utf8");
    // Cards keep a portrait crop. Stills and loops both cover the card so no dark bars show.
    expect(workCss).toContain("aspect-ratio: 4 / 5");
    expect(workCss).toContain("object-fit: cover");
    expect(workCss).not.toContain("object-fit: contain");
    // Dark review hides the pale wash that otherwise shows as gray bands around the footer.
    expect(readFileSync("public/hero-stage.css", "utf8")).toContain("html.dark.rz-paper body::before");
    expect(readFileSync("public/hero-stage.css", "utf8")).toContain("html.rz-spectrum.rz-home-page .rz-ft");
    // The Work row runs edge to edge, with the same fade on both sides.
    expect(workCss).toContain("mask-image: linear-gradient(90deg, transparent, #000 48px, #000 calc(100% - 48px), transparent)");
    expect(work).toContain("home-reel-set");
    // Mouse drag must beat native image drag, then resume unless a keyboard user is tabbing the row.
    expect(work).toContain("card.draggable = false");
    expect(work).toContain("img.draggable = false");
    expect(work).toContain("setPointerCapture");
    expect(work).toContain(":focus-visible");
    expect(workCss).toContain("-webkit-user-drag: none");
    expect(workCss).toContain("user-select: none");
    expect(home).toContain('id="work"');
    expect(home).toContain('id="home-tiles"');
    expect(home).not.toContain("Move through the films.");
    expect(home).not.toContain("home-stage");
    expect(home).not.toContain("home-thumbs");
    expect(home).not.toContain("home-cats");
    // Phone homepage keeps the floating pill, and the studio still fills the screen.
    expect(heroCss).toContain("Phone homepage keeps the floating pill");
    expect(heroCss).not.toContain("Phone homepage bar");
    expect(heroCss).not.toContain("width: 100% !important");
    expect(home).not.toContain('id="index"');
    expect(home).not.toContain("Work by name.");
    expect(home).not.toContain("What we make");
    expect(home).not.toContain("Visit the house");
    expect(home).not.toContain("Solstalgia Mall");
    expect(home).not.toContain("Indoléstic");
    expect(home).not.toContain("ROI");
    expect(home.toLowerCase()).not.toContain("music video");
    expect(home).not.toContain("—");
    expect(heroJs).toContain("New from ");
    expect(heroJs).toContain("cleanCopy");
    // Signed-out card leads with project access. What's on rotates, and Cozal's newest is Angels in the Snow.
    expect(home).toContain("Working with Rhozeland?");
    expect(home).toContain("Sign in to check on your project.");
    expect(home).toContain("New from Cozal: Angels in the Snow");
    expect(home).not.toContain("New from Cozal: Sefra");
    expect(heroJs).toContain("angels-in-the-snow-cozal");
    expect(heroJs).toContain("lucky-charm-carina");
    expect(home).toContain("What's on");
    expect(heroCss).toContain("studio-card-ticker-label");
    // The live ticker still leads with Sefra, so the card no longer reads news_ticker_items.
    expect(heroJs).not.toContain("news_ticker_items");
    expect(heroJs).toContain("5000");
    expect(heroJs).toContain("prefers-reduced-motion");
    expect(readFileSync("public/portfolio-projects.json", "utf8")).toContain("lucky-charm-carina");
    expect(home).toContain("data-make=\"Film\"");
    expect(readFileSync("public/home-work.css", "utf8")).toContain("clamp(56px, 8vw, 120px)");
    expect(heroCss).toContain("max-height: 120px");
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
    expect(readFileSync("public/shared.js", "utf8")).toContain("Play</a>");
    expect(readFileSync("public/shared.js", "utf8")).not.toContain("My submissions', '/submissions'");
    expect(readFileSync("src/components/SiteNav.tsx", "utf8")).not.toContain('href="/submissions"><FolderKanban size={24}');
    // The spectrum sheet zeros stage margins, so the submissions column centres itself.
    expect(readFileSync("src/create/submissions.css", "utf8")).toContain("margin-inline: auto");
    expect(readFileSync("src/create/submissions.css", "utf8")).toContain("width: min(1120px, 100%)");
    expect(readFileSync("src/components/SiteNav.tsx", "utf8")).toContain('href="/play"');
    // Theme persists from the saved choice or the OS, and the review URL still forces dark.
    expect(readFileSync("public/rz-theme.js", "utf8")).toContain("theme-override");
    expect(readFileSync("public/rz-theme.js", "utf8")).toContain("prefers-color-scheme: dark");
    expect(readFileSync("src/components/SiteNav.tsx", "utf8")).toContain("rzApplyTheme");
    expect(readFileSync("public/shared.js", "utf8")).toContain("window.rzApplyTheme");
    expect(readFileSync("src/create/project-paper.css", "utf8")).toContain("html.dark .rz-flow.rz-release-view");
    expect(readFileSync("public/rz-fx.css", "utf8")).toContain("html.dark canvas.spectrum-bg");
    expect(readFileSync("public/site-nav.css", "utf8")).toContain("html.dark.release-mode header.site-nav.rz-hd.is-stuck::before");
    expect(readFileSync("src/components/SiteFooter.tsx", "utf8")).toContain('href="/play"');
    // Play and RhozeOS carry the same footer icons as Work, Shop, and About.
    expect(readFileSync("src/components/SiteFooter.tsx", "utf8")).toContain("<Play {...ICON} />Play");
    expect(readFileSync("src/components/SiteFooter.tsx", "utf8")).toContain("<Orbit {...ICON} />");
    expect(readFileSync("public/shared.js", "utf8")).toContain("ic('play', 20) + 'Play</a>'");
    expect(readFileSync("public/shared.js", "utf8")).toContain("ic('rhozeos', 20) + 'RhozeOS</a></nav>'");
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
  it("keeps the eBay Live posters free of baked-in grey wall strips", async () => {
    // Outer 2% of each still must be card, sleeve, or hand. A near-uniform light grey band is the old wall strip.
    for (const file of [
      "public/covers/ebay-live.webp",
      "public/covers/ebay-live-16x9.webp",
      "public/media/cases/ebay-live/poster.jpg",
    ]) {
      const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const { width, height, channels } = info;
      const bandW = Math.max(1, Math.round(width * 0.02));
      const bandH = Math.max(1, Math.round(height * 0.02));
      const bands = [
        { name: "left", x0: 0, y0: 0, x1: bandW, y1: height },
        { name: "right", x0: width - bandW, y0: 0, x1: width, y1: height },
        { name: "top", x0: 0, y0: 0, x1: width, y1: bandH },
        { name: "bottom", x0: 0, y0: height - bandH, x1: width, y1: height },
      ];
      for (const band of bands) {
        let sum = 0;
        let sumSq = 0;
        let satSum = 0;
        let n = 0;
        for (let y = band.y0; y < band.y1; y++) {
          for (let x = band.x0; x < band.x1; x++) {
            const i = (y * width + x) * channels;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            sum += lum;
            sumSq += lum * lum;
            satSum += mx > 1 ? (mx - mn) / mx : 0;
            n++;
          }
        }
        const mean = sum / n;
        const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
        const sat = satSum / n;
        const uniformGrey = mean > 170 && sat < 0.12 && std < 12;
        expect(uniformGrey, `${file} ${band.name} edge`).toBe(false);
        // A thin strip can hide inside a mixed 2% band, so each outer column and row is checked too.
        const vertical = band.name === "left" || band.name === "right";
        const lines = vertical ? band.x1 - band.x0 : band.y1 - band.y0;
        for (let line = 0; line < lines; line++) {
          let lineSum = 0;
          let lineSq = 0;
          let lineSat = 0;
          let lineN = 0;
          const start = vertical ? band.y0 : band.x0;
          const end = vertical ? band.y1 : band.x1;
          for (let i = start; i < end; i++) {
            const x = vertical ? band.x0 + line : i;
            const y = vertical ? i : band.y0 + line;
            const p = (y * width + x) * channels;
            const r = data[p];
            const g = data[p + 1];
            const b = data[p + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;
            const mx = Math.max(r, g, b);
            const mn = Math.min(r, g, b);
            lineSum += lum;
            lineSq += lum * lum;
            lineSat += mx > 1 ? (mx - mn) / mx : 0;
            lineN++;
          }
          const lineMean = lineSum / lineN;
          const lineStd = Math.sqrt(Math.max(0, lineSq / lineN - lineMean * lineMean));
          const lineSatMean = lineSat / lineN;
          const lineGrey = lineMean > 170 && lineSatMean < 0.12 && lineStd < 12;
          expect(lineGrey, `${file} ${band.name} ${vertical ? "column" : "row"} ${line}`).toBe(false);
        }
      }
    }
  });
});
