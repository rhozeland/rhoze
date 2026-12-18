import { existsSync, readFileSync } from "node:fs";
import { ERAS, TIMELINE_INTRO } from "./timeline";

const banned = /creative house|\bstudio\b|music video|part 1|part 2|rhozeos/i;

describe("about timeline", () => {
  it("starts in 2016 and uses published pictures", () => {
    expect(ERAS[0]?.years.startsWith("2016")).toBe(true);
    expect(TIMELINE_INTRO.toLowerCase()).toContain("toronto content house");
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
});
