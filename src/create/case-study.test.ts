import { describe, expect, it } from "vitest";
import { coverChain, moreFrom, paletteFor, PALETTES, youtubeId } from "./case-study";

describe("case-study helpers", () => {
  it("picks the same named palette for a slug every time", () => {
    expect(paletteFor("the-mask-ooak")).toBe(paletteFor("the-mask-ooak"));
    expect(PALETTES).toContain(paletteFor("the-mask-ooak"));
  });
  it("reads YouTube ids and ignores other links", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=tsW5qU0Qx-I&t=2s")).toBe("tsW5qU0Qx-I");
    expect(youtubeId("https://youtu.be/WLpDRh8JsxY")).toBe("WLpDRh8JsxY");
    expect(youtubeId("https://www.instagram.com/p/Ck2JBEDLcxA/")).toBe("");
  });
  it("tries the sharpest cover first and never invents one", () => {
    expect(coverChain("abc", "/images/x.jpg")).toEqual(["https://i.ytimg.com/vi/abc/maxresdefault.jpg", "/images/x.jpg", "https://i.ytimg.com/vi/abc/hqdefault.jpg"]);
    expect(coverChain(undefined, null)).toEqual([]);
  });
  it("lists only other projects by the same artist", () => {
    const rows = [{ slug: "a", artist: "Cozal" }, { slug: "b", artist: "Ess B, cozal" }, { slug: "c", artist: "Ooak" }];
    expect(moreFrom(rows, "a", ["Cozal"]).map((r) => r.slug)).toEqual(["b"]);
  });
});
