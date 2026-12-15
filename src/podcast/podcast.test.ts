import { existsSync, readFileSync } from "node:fs";
import { PODCAST, episodesInSeason } from "./catalog";

const HIDDEN_GUID = "74d5d103-6429-40e5-9231-d1c5d3722e9c";

describe("public podcast catalog", () => {
  it("lists 19 episodes and leaves the hidden one out", () => {
    expect(PODCAST.library_id).toBe(843596);
    expect(PODCAST.episodes).toHaveLength(19);
    expect(episodesInSeason(1)).toHaveLength(13);
    expect(episodesInSeason(2)).toHaveLength(6);
    expect(episodesInSeason(2)[0]?.slug).toBe("ep20-carina");
    expect(episodesInSeason(2)[0]?.guid).toBe("6f2c2ccd-e6fd-42f9-9364-0e126bb6e4df");
    const blob = JSON.stringify(PODCAST);
    expect(blob).not.toContain(HIDDEN_GUID);
    expect(blob.toLowerCase()).not.toMatch(/ooak|indol|studio/);
    for (const episode of PODCAST.episodes) {
      expect(episode.embed_url).toBe(`https://iframe.mediadelivery.net/embed/843596/${episode.guid}`);
      expect(episode.thumbnail.startsWith("/podcast/thumbs/")).toBe(true);
      expect(existsSync(`public${episode.thumbnail}`)).toBe(true);
      expect(episode.guest.length).toBeGreaterThan(0);
      expect(episode.duration).toMatch(/^\d+:\d{2}$/);
    }
  });

  it("does not ask anyone to sign in", () => {
    const page = readFileSync("src/podcast/PodcastPages.tsx", "utf8");
    const css = readFileSync("src/podcast/podcast.css", "utf8");
    expect(page).not.toMatch(/sign in|members-only|supabase\.auth/i);
    expect(page).toContain('loading="lazy"');
    expect(css).toContain("aspect-ratio:16/9");
  });
});
