import { describe, expect, it } from "vitest";
import { workBuckets, workLabel } from "./work-buckets";

describe("work buckets", () => {
  it("labels the MEE$CH podcast as a podcast, never a music video", () => {
    const item = { title: "MEE$CH Rhoze Podcast Ep 17", category: "music", discipline: ["Podcast", "Music"] };
    expect(workLabel(item)).toBe("Podcast");
    expect(workBuckets(item)).toEqual(["videos"]);
    expect(workBuckets(item)).not.toContain("music");
  });

  it("keeps a promo reel out of the music-video label", () => {
    const item = { title: "Lucky Charm", category: "music", discipline: ["Promo reel", "Green screen"] };
    expect(workLabel(item)).toBe("Promo reel");
    expect(workBuckets(item)).toContain("videos");
    expect(workBuckets(item)).not.toContain("music");
  });

  it("lets a music video live in Videos and Music", () => {
    const item = { title: "Sefra", category: "music", discipline: ["Music video", "Artist development"] };
    expect(workLabel(item)).toBe("Music video");
    expect(workBuckets(item)).toEqual(expect.arrayContaining(["videos", "music"]));
  });

  it("sends events to Experiences and commercials to Videos", () => {
    expect(workBuckets({ title: "Vibrant Media Night", category: "event", discipline: ["Event", "Commercial", "Sizzle"] })).toEqual(expect.arrayContaining(["experiences", "videos"]));
    expect(workBuckets({ title: "Saunoa", category: "commercial", discipline: ["Commercial", "Brand film"] })).toContain("videos");
    expect(workBuckets({ title: "Saunoa", category: "commercial", discipline: ["Commercial", "Brand film"] })).not.toContain("experiences");
  });

  it("puts artwork and rebrands in Design and audio releases in Music", () => {
    expect(workBuckets({ title: "Figure It Out", kind: "artwork", tag: "Artwork", category: "visual" })).toContain("design");
    expect(workBuckets({ title: "2025/2026 Development", kind: "brand", tag: "Rebrand", category: "development" })).toContain("design");
    expect(workBuckets({ title: "1998", kind: "release", tag: "Full Release", category: "audio" })).toEqual(["music"]);
  });
});
