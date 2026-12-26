import { existsSync, readFileSync } from "node:fs";
import { ERAS, TIMELINE_INTRO } from "./timeline";

const banned = /creative house|\bstudio\b|music video|part 1|part 2|rhozeos/i;

describe("about timeline", () => {
  it("starts in 2016 and uses published pictures", () => {
    expect(ERAS[0]?.years.startsWith("2016")).toBe(true);
    expect(TIMELINE_INTRO.toLowerCase()).toContain("toronto content house");
    expect(TIMELINE_INTRO.toLowerCase()).toMatch(/artists|live events|worlds|brand/);
    const blob = TIMELINE_INTRO + JSON.stringify(ERAS);
    expect(blob).not.toMatch(banned);
    const srcs = new Set<string>();
    for (const era of ERAS) {
      for (const shot of era.media) srcs.add(shot.src);
      for (const entry of era.entries) {
        expect(entry.copy.length).toBeGreaterThan(20);
        for (const shot of entry.media) srcs.add(shot.src);
      }
    }
    expect(srcs.size).toBeGreaterThan(8);
    for (const src of srcs) expect(existsSync(`public${src}`), src).toBe(true);
  });

  it("keeps the podcast off the pill and on the about page", () => {
    const nav = readFileSync("src/components/SiteNav.tsx", "utf8");
    const footer = readFileSync("src/components/SiteFooter.tsx", "utf8");
    const shared = readFileSync("public/shared.js", "utf8");
    const about = readFileSync("src/about/AboutPage.tsx", "utf8");
    const page = readFileSync("about.html", "utf8");
    expect(nav).not.toMatch(/href: "\/podcast"/);
    expect(footer).not.toMatch(/href: "\/podcast"/);
    expect(shared).not.toMatch(/\['podcast', 'Podcast', '\/podcast'\]/);
    expect(about).toContain('id="podcast"');
    expect(about).toContain("<PodcastBoard");
    expect(page).toContain('href="/story.css"');
    expect(page).toContain('src="/story.js"');
    expect(about + page).not.toMatch(banned);
  });

  it("keeps both about addresses on one history page", () => {
    const about = readFileSync("src/about/AboutPage.tsx", "utf8");
    const vite = readFileSync("vite.config.ts", "utf8");
    const story = readFileSync("public/story.js", "utf8");
    const css = readFileSync("public/story.css", "utf8");
    expect(existsSync("about.html")).toBe(true);
    expect(vite).toContain('req.url.replace(/^\\/about\\/?/, "/about.html")');
    expect(vite).toContain('path.join(aboutDir, "index.html")');
    expect(about).toContain('data-tl-live');
    expect(about).toContain("<TimelineSpine");
    expect(about).toContain("<DepthFrame");
    expect(story).toContain("data-tl-live");
    expect(css).toContain(".tl-spine");
    expect(css).toContain("overflow:visible");
    expect(readFileSync("public/site-nav.css", "utf8")).toContain("html.tl-history:not(.site-embedded) body:has(.site-nav){padding:0!important;background:transparent!important");
    expect(readFileSync("about.html", "utf8")).toContain('src="/rz-fx.js"');
    expect(readFileSync("about.html", "utf8")).toContain('href="/rz-fx.css"');
    expect(readFileSync("public/story.css", "utf8")).toContain("background:transparent");
    expect(readFileSync("public/story.css", "utf8")).toContain("html.tl-history{background:");
    expect(css).toContain("min-width:148px");
    expect(css).toContain("html.site-embedded .tl-rail{top:28px;transform:none}");
    expect(readFileSync("index.html", "utf8")).toContain("routeKey === 'about'");
    expect(about).toContain("rail.scrollWidth <= rail.clientWidth + 4");
    expect(readFileSync("src/create/liquid-board.css", "utf8")).toContain("background-image: none");
    expect(readFileSync("public/site-nav.css", "utf8")).toContain("html.release-mode:not(.site-embedded) body:has(.site-nav){padding:var(--site-page-gutter)!important");
    expect(css).toContain("prefers-reduced-motion");
    expect(about + css).not.toMatch(/rainbow|iridescent|conic-gradient/i);
  });
});
