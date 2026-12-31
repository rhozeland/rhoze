import { existsSync, readFileSync } from "node:fs";
import { ERAS, INTRO_LINES, ORIGIN_FILM, TIMELINE_INTRO } from "./timeline";
import { PODCAST } from "../podcast/catalog";

const banned = /creative house|\bstudio\b|music video|part 1|part 2|rhozeos|indolestic|catacombs|saunoa|toronto wholesale meats|songwriting camp|—/i;
const removed = /vero media|after the night ends|haunted harbour|lucky charm|just call me|we the ones|ooak|flvmeland|mixer/i;
// About tells the company journey. Named projects, releases, and artist credits stay on /work.
const namedWork = /blast processing|sensimelia|julzmadethisone|gotta go|straightdizzy|\bmarv\b|sefra|runner'?s club|toronto blockchain week|server incognito|inter\/access|solstalgia|\b1998\b|cozal|rising phoenix|\bjsal\b|michael l[eé]|vanshika|ten years|original worlds/i;

function walkMedia() {
  const stills = new Set<string>();
  const videos = new Set<string>([ORIGIN_FILM.src, ORIGIN_FILM.hls]);
  for (const era of ERAS) {
    const items = [era.stage, ...era.media];
    for (const item of items) {
      if (item.kind === "still") stills.add(item.src);
      else {
        stills.add(item.poster);
        videos.add(item.src);
        videos.add(item.hls);
        if (item.kind === "loop" && item.webm) videos.add(item.webm);
        if (item.kind === "loop" && item.src720) videos.add(item.src720);
      }
    }
  }
  return { stills, videos };
}

describe("about timeline", () => {
  it("tells the Rhozeland story in year order", () => {
    expect(ERAS.map((era) => era.code)).toEqual(["01", "02", "03", "04", "05", "06"]);
    expect(ERAS.map((era) => era.title)).toEqual([
      "A circle of friends",
      "Opening a space on College St",
      "Growing a community",
      "Becoming a content house",
      "Becoming an online platform",
      "Where Rhozeland is now",
    ]);
    expect(ERAS.map((era) => era.years)).toEqual(["2016", "2021", "2023", "2026", "The app", "Today"]);
    // Dated chapters only move forward. A later chapter with no sourced year uses a short label.
    expect(ERAS.map((era) => era.years).filter((years) => /^\d{4}$/.test(years))).toEqual(["2016", "2021", "2023", "2026"]);
    expect(new Set(ERAS.map((era) => era.years)).size).toBe(ERAS.length);
    expect(ERAS[0]?.years.startsWith("2016")).toBe(true);
    expect(INTRO_LINES).toHaveLength(3);
    expect(TIMELINE_INTRO.toLowerCase()).toContain("toronto content house");
    expect(TIMELINE_INTRO.toLowerCase()).toContain("online platform");
    expect(ERAS.map((era) => era.layout)).toEqual(["bleed", "space", "night", "ink", "platform", "close"]);
    const blob = TIMELINE_INTRO + JSON.stringify(ERAS) + ORIGIN_FILM.caption;
    expect(blob).not.toMatch(banned);
    expect(blob).not.toMatch(removed);
    expect(blob).not.toMatch(namedWork);
    expect(blob).toContain("Open sessions");
    expect(blob).toContain("The Rhoze Podcast grew out of that community.");
    expect(blob).toContain("The College St space.");
    expect(blob).toContain("Behind the scenes on set in Toronto.");
    expect(blob).toContain("fans back artists");
    expect(blob).toContain("Friends making things together in Toronto.");
    // Chapter 01 stays a still. The sidewalk loop cuts the nearest person at the chest.
    expect(ERAS[0]?.stage.kind).toBe("still");
    expect(ERAS[0]?.media).toEqual([]);
    // Chapter 02 stays the wide College St still. The pan loop splits the room on a door frame.
    expect(ERAS[1]?.stage.kind).toBe("still");
    expect(ERAS[1]?.stage.kind === "still" ? ERAS[1].stage.src : "").toBe("/about/ch03-first-home-college.webp");
    expect(blob).not.toContain("0c686880-5d8a-4b79-be48-12c2ca383339");
    expect(blob).not.toContain("ch05-community-night-guests");
    expect(blob).not.toContain("ch05-community-night-entrance");
    expect(ERAS[2]?.media).toEqual([]);
    expect(ERAS.map((era) => era.yearMark)).toEqual(["01", "02", "03", "04", "05", "06"]);
    expect(new Set(ERAS.map((era) => era.yearMark)).size).toBe(ERAS.length);
    expect(blob).not.toContain("ch01-crew-street");
    expect(blob).not.toContain("ch02-blast-processing");
    expect(blob).not.toContain("ch06-solstalgia");
    expect(blob).not.toContain("ch03-julz-1998");
    expect(blob).not.toContain("michael-vanshika");
    expect(ORIGIN_FILM.src).toContain("b-cdn.net");
    expect(ORIGIN_FILM.src).not.toContain("youtube");
    const { stills, videos } = walkMedia();
    expect(stills.size).toBeGreaterThanOrEqual(6);
    for (const src of stills) expect(existsSync(`public${src}`), src).toBe(true);
    for (const src of videos) {
      // Hosted films stay on Bunny. The Today montage is a short local file, like the other site videos.
      if (src.startsWith("/about/")) expect(existsSync(`public${src}`), src).toBe(true);
      else expect(src.startsWith("https://vz-4c4059c7-b21.b-cdn.net/")).toBe(true);
    }
    expect(ERAS[5]?.stage.kind).toBe("loop");
    expect(ERAS[5]?.stage.caption).toBe("Rhozeland, 2026.");
    // v2 names keep the recut off the cached first-cut URLs.
    expect(ERAS[5]?.stage.kind === "loop" && ERAS[5].stage.src).toBe("/about/rhozeland-today-v2-1080p.mp4");
    expect(existsSync("public/about/rhozeland-today-v2-poster.jpg")).toBe(true);
    expect(existsSync("public/about/rhozeland-today-poster.jpg")).toBe(false);
    expect(existsSync("public/about/ch01-crew-street.webp")).toBe(false);
    expect(existsSync("public/about/ch04-on-set.webp")).toBe(true);
    expect(existsSync("public/about/ch05-start-project.webp")).toBe(true);
    expect(existsSync("public/about/ch01-park-friends.webp")).toBe(true);
    // Named project stills stay off About, including Solstalgia and the streetcar frame.
    for (const gone of [
      "ch06-solstalgia-mall.webp",
      "ch06-solstalgia-storefront.webp",
      "ch04-on-set-toronto.webp",
      "ch04-set-lights.webp",
      "ch02-blast-processing.webp",
      "ch02-sensimelia.webp",
      "ch03-julz-1998.webp",
      "ch04-runners-club.webp",
      "ch04-sefra-cozal.webp",
      "ch04-toronto-blockchain-week.webp",
      "ch06-server-incognito.webp",
    ]) {
      expect(existsSync(`public/about/${gone}`), gone).toBe(false);
    }
    expect(blob).toContain("/about/ch01-park-friends.webp");
    expect(blob).not.toContain("/about/ch04-set-lights.webp");
    // Story stills stay full frames. Letterboxed loops and project covers stay off About.
    for (const era of ERAS) {
      for (const item of [era.stage, ...era.media]) {
        if (item.kind === "still") expect(item.fit).toBe("cover");
        expect(item.caption).not.toMatch(namedWork);
      }
    }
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
    expect(about).toContain("OriginFilm");
    expect(about).toContain("INTRO_LINES");
    expect(about).toContain("Making things together since 2016");
    expect(about).not.toContain("Ten years");
    expect(about).toContain("/podcast/${episode.slug}");
    expect(about).toContain("Newest first");
    expect(about).toContain("Oldest first");
    expect(about).toContain("ab-pod-rail");
    expect(about).toContain("is-dragging");
    // A half-visible card hides its guest name, so the rail edge cannot cut the words.
    expect(about).toContain("is-peek");
    expect(readFileSync("src/about/about.css", "utf8")).toContain(".ab-pod-slot.is-peek");
    // Pointer capture waits until the hand moves, so a card click can still open the player.
    expect(about).toContain("setPointerCapture");
    expect(about.indexOf("drag.moved = true")).toBeLessThan(about.indexOf("setPointerCapture"));
    expect(readFileSync("src/about/about.css", "utf8")).toContain(".ab-pod-rail.is-dragging");
    expect(about).not.toContain("PODCAST_FEATURED");
    expect(about).not.toContain("ab-pod-all");
    expect(about).not.toContain("Every episode");
    expect(about).not.toContain('href="/podcast"');
    expect(about).not.toContain("Watch all");
    expect(about.indexOf('id="podcast"')).toBeGreaterThan(about.indexOf("chapter-03"));
    expect(about.indexOf("PodcastSection")).toBeGreaterThan(about.indexOf('era.id === "chapter-03"'));
    expect(PODCAST.episodes).toHaveLength(20);
    expect(PODCAST.episodes.find((episode) => episode.slug === "ep06-ooak")?.guest).toBe("Ooak");
    expect(page).toContain('href="/story.css"');
    expect(page).toContain('src="/story.js"');
    expect(about + page).not.toMatch(banned);
    expect(about + page).not.toMatch(namedWork);
    expect(about).not.toContain("ch05-community-night-entrance");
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
    expect(about).toContain("carouselMedia");
    expect(about).toContain("extras.length === 1");
    expect(about).toContain("StillFigure");
    expect(about).toContain("TodayMontage");
    expect(readFileSync("src/about/players.tsx", "utf8")).toContain('preload="metadata"');
    expect(readFileSync("src/about/players.tsx", "utf8")).toContain("playsInline");
    expect(readFileSync("src/about/players.tsx", "utf8")).toContain("(max-width: 767px)");
    expect(readFileSync("src/about/about.css", "utf8")).toContain(".ab-close-frame video");
    expect(about).toContain("chapterLabel");
    expect(about).toContain("{chapterLabel(era)}");
    // Chapters stay stacked: copy on top, picture below. No left/right split and no flipped columns.
    expect(about).not.toContain("is-flip");
    expect(about).not.toContain("era.flip");
    expect(readFileSync("src/about/about.css", "utf8")).not.toContain("is-flip");
    expect(readFileSync("src/about/about.css", "utf8")).not.toContain("minmax(280px,5fr) minmax(0,7fr)");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("grid-template-columns:minmax(0,1fr)");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("object-fit:cover");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("aspect-ratio:16/9");
    // Active rail type stays paper-on-ink in light mode, including the nested podcast link.
    expect(readFileSync("src/about/about.css", "utf8")).toContain("color:#F4F6F7;-webkit-text-fill-color:#F4F6F7");
    expect(readFileSync("src/about/about.css", "utf8")).not.toContain("color:#FAE704;-webkit-text-fill-color:#FAE704");
    expect(readFileSync("src/about/timeline.ts", "utf8")).not.toContain("2023 to 2026");
    expect(readFileSync("src/about/timeline.ts", "utf8")).not.toContain("2021 to now");
    // Release art is gone. The College St room is the chapter stage, with no album pair under it.
    expect(about).not.toContain("ch03-julz-1998");
    expect(about).not.toContain("ab-layers");
    expect(about).not.toContain("ch06-solstalgia");
    expect(about).not.toContain("ch04-on-set-toronto");
    expect(about).not.toContain("ch04-set-lights");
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
    expect(readFileSync("src/create/liquid-board.css", "utf8")).toContain("background-image: none");
    expect(readFileSync("public/site-nav.css", "utf8")).toContain("html.release-mode:not(.site-embedded) body:has(.site-nav){padding:var(--site-page-gutter)!important");
    expect(css).toContain("prefers-reduced-motion");
    expect(about + css).not.toMatch(/rainbow|iridescent|conic-gradient/i);
    expect(readFileSync("src/about/about.css", "utf8")).not.toMatch(/rainbow|iridescent|conic-gradient/i);
    // About and episode pages keep the saved theme, so light and dark can both be checked.
    expect(readFileSync("about.html", "utf8")).toContain("/rz-theme.js");
    expect(readFileSync("podcast.html", "utf8")).toContain("/rz-theme.js");
    expect(readFileSync("public/rz-theme.js", "utf8")).toContain("theme-override");
    expect(readFileSync("src/components/SiteNav.tsx", "utf8")).toContain("rzApplyTheme");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("html.dark .ab-page");
    // On-screen type must finish its fade, including a heading that only peeks in at the bottom.
    expect(readFileSync("src/about/motion.tsx", "utf8")).toContain('viewport={{ once: true, margin: "0px" }}');
    // About headlines stay whole: no overflow-hidden word mask, and the line box clears the descenders.
    expect(readFileSync("public/rz-fx.js", "utf8")).toContain("el.closest('.ab-page')");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("1.14 Inter");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("1.16 Inter");
    // The year rail lifts off the footer, so the close of the story does not cover those words.
    expect(readFileSync("src/about/AboutPage.tsx", "utf8")).toContain("useRailClearance");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("ab-rail.is-shifted");
    // The rail and the closing block leave room so the next headline is not cut by the screen edge.
    expect(readFileSync("src/about/about.css", "utf8")).toContain("padding:56px 0 120px");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("padding-bottom:200px");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("scroll-margin-top:136px");
    // The origin film stays a still until play, so its video layer cannot cover the chapter photo.
    expect(readFileSync("src/about/players.tsx", "utf8")).toContain("ab-film-poster");
    expect(readFileSync("src/about/about.css", "utf8")).toContain("contain:paint");
  });
});
