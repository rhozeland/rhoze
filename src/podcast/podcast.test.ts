import { existsSync, readFileSync } from "node:fs";
import { PODCAST, episodeNeighbors, episodesInSeason } from "./catalog";

describe("public podcast catalog", () => {
  it("lists 20 episodes including Season 1 Ep 6", () => {
    expect(PODCAST.library_id).toBe(843596);
    expect(PODCAST.episodes).toHaveLength(20);
    expect(episodesInSeason(1)).toHaveLength(14);
    expect(episodesInSeason(2)).toHaveLength(6);
    expect(episodesInSeason(2)[0]?.slug).toBe("ep20-carina");
    expect(episodesInSeason(2)[0]?.guid).toBe("6f2c2ccd-e6fd-42f9-9364-0e126bb6e4df");
    // Ep 6 sits between Ep 5 and Ep 7 so prev/next and the season rail stay in publish order.
    const season1 = episodesInSeason(1);
    expect(season1.map((episode) => episode.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    const ep6 = PODCAST.episodes.find((episode) => episode.slug === "ep06-ooak");
    expect(ep6?.guid).toBe("74d5d103-6429-40e5-9231-d1c5d3722e9c");
    expect(ep6?.guest).toBe("Ooak");
    expect(ep6?.duration).toBe("30:08");
    expect(ep6?.embed_url).toBe("https://iframe.mediadelivery.net/embed/843596/74d5d103-6429-40e5-9231-d1c5d3722e9c");
    const blob = JSON.stringify(PODCAST);
    expect(blob.toLowerCase()).not.toMatch(/indol|studio/);
    expect(PODCAST.episodes.map((episode) => episode.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
    // Prev/next follows publish order, including Ep 5 to 6 to 7 and the Season 1 to 2 cut.
    expect(episodeNeighbors("ep05-sina").next?.slug).toBe("ep06-ooak");
    expect(episodeNeighbors("ep06-ooak").prev?.slug).toBe("ep05-sina");
    expect(episodeNeighbors("ep06-ooak").next?.slug).toBe("ep07-lex-carter");
    expect(episodeNeighbors("ep07-lex-carter").prev?.slug).toBe("ep06-ooak");
    expect(episodeNeighbors("ep14-marv").next?.slug).toBe("ep15-ezra-dey");
    expect(episodeNeighbors("ep15-ezra-dey").prev?.slug).toBe("ep14-marv");
    for (const episode of PODCAST.episodes) {
      expect(episode.embed_url).toBe(`https://iframe.mediadelivery.net/embed/843596/${episode.guid}`);
      expect(episode.thumbnail.startsWith("/podcast/thumbs/")).toBe(true);
      expect(existsSync(`public${episode.thumbnail}`)).toBe(true);
      expect(episode.guest.length).toBeGreaterThan(0);
      expect(episode.duration).toMatch(/^\d+:\d{2}$/);
      expect(episode.status).toBe("finished");
    }
    // Ep 18 uses the original YouTube artwork, including the title text, at the same 1280x720 card size as the other episodes.
    expect(PODCAST.episodes.find((episode) => episode.slug === "ep18-sk-twxll")?.thumbnail).toBe("/podcast/thumbs/ep18-sk-twxll.jpg");
    const ep18 = readFileSync("public/podcast/thumbs/ep18-sk-twxll.jpg");
    // JPEG size lives in the start-of-frame marker. 1280x720 matches the other episode cards.
    const sof = ep18.indexOf(Buffer.from([0xff, 0xc0]));
    expect(sof).toBeGreaterThan(0);
    expect(ep18.readUInt16BE(sof + 5)).toBe(720);
    expect(ep18.readUInt16BE(sof + 7)).toBe(1280);
  });

  it("does not ask anyone to sign in", () => {
    const page = readFileSync("src/podcast/PodcastPages.tsx", "utf8");
    const css = readFileSync("src/podcast/podcast.css", "utf8");
    expect(page).not.toMatch(/sign in|members-only|supabase\.auth/i);
    expect(page).toContain('loading="lazy"');
    expect(page).toContain("iframe");
    expect(page).toContain('referrerPolicy="no-referrer"');
    expect(page).not.toContain("canEmbed");
    expect(css).toContain("aspect-ratio:16/9");
    // Dark episode pages paint a solid ink canvas, so paper type stays readable.
    expect(css).toContain("html.dark.rz-flux-public canvas.spectrum-bg");
    expect(css).toContain("background:#161314!important");
    // Episode titles keep their descenders above the guest line.
    expect(css).toContain("1.15 var(--rz-display");
    expect(css).toContain(".rz-pod-episode .rz-pod-guest{margin:10px 0 0}");
  });
});
