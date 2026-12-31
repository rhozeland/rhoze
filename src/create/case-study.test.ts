import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { eventLinksOf, filterWork, hoverClip, WORK_CATEGORIES, PROJECT_SLUG_ALIASES, PROJECTS_GONE, YOUTUBE_VIEWS, coverChain, houseCopy, moreFrom, paletteFor, PALETTES, publicSlugRedirect, rhozeosStamp, shortKey, visibleCredit, youtubeId } from "./case-study";

describe("case-study helpers", () => {
  it("picks the same named palette for a slug every time", () => {
    expect(paletteFor("sefra-cozal")).toBe(paletteFor("sefra-cozal"));
    expect(PALETTES).toContain(paletteFor("sefra-cozal"));
  });
  it("reads YouTube ids and ignores other links", () => {
    expect(youtubeId("https://www.youtube.com/watch?v=tsW5qU0Qx-I&t=2s")).toBe("tsW5qU0Qx-I");
    expect(youtubeId("https://youtu.be/WLpDRh8JsxY")).toBe("WLpDRh8JsxY");
    expect(youtubeId("https://www.instagram.com/p/Ck2JBEDLcxA/")).toBe("");
  });
  it("tries the sharpest cover first and never invents one", () => {
    expect(coverChain("abc", "/images/x.jpg")).toEqual(["/images/x.jpg", "https://i.ytimg.com/vi/abc/maxresdefault.jpg", "https://i.ytimg.com/vi/abc/hqdefault.jpg"]);
    expect(coverChain(undefined, null)).toEqual([]);
  });
  it("lists only other projects by the same artist", () => {
    const rows = [{ slug: "a", artist: "Cozal" }, { slug: "b", artist: "Ess B, cozal" }, { slug: "c", artist: "Vampurp" }];
    expect(moreFrom(rows, "a", ["Cozal"]).map((r) => r.slug)).toEqual(["b"]);
  });
});

describe("verified counts and credits", () => {
  it("keeps the checked YouTube counts and one Runner's Club page", () => {
    expect(YOUTUBE_VIEWS["sefra-cozal"]).toBe(101029);
    expect(YOUTUBE_VIEWS["holy-water-cozal"]).toBe(60087);
    expect(PROJECT_SLUG_ALIASES["telephone-runner-s-club"]).toBe("runners-club");
    expect(PROJECT_SLUG_ALIASES["who-runs-the-world-ii-runner-s-club"]).toBe("runners-club");
    expect(visibleCredit("Indoléstic")).toBe(false);
    expect(visibleCredit("Cozal")).toBe(true);
    // Ooak used to be hidden with the old RhozeOS-only ban. The name stays on the site now.
    expect(visibleCredit("Ooak")).toBe(true);
    expect(houseCopy("runners-club", "Shot with Ooak")).toBe("Shot with Ooak");
    expect(houseCopy("fus", "Cut at the studio with Indoléstic")).toBe("Cut at the content house with");
    const banned = ["music", "video"].join(" ");
    expect(houseCopy("just-call-me-ess-b", `"Just Call Me" is the official ${banned} by Ess B, released on YouTube on April 17, 2026.`)).toBe("\"Just Call Me\" is Ess B's official film, released on YouTube on April 17, 2026.");
    expect(houseCopy("just-call-me-ess-b", `Rhozeland shot and edited the ${banned}, working directly with Ess B.`)).toBe("Rhozeland shot and edited the film, working directly with Ess B.");
    expect(PROJECT_SLUG_ALIASES["fus-rhozeland-indolestic-straightdizzy-roosevelth-marv"]).toBe("fus");
    expect(PROJECT_SLUG_ALIASES["iceland-pickups-yeriim-straightdizzy-indolestic"]).toBe("iceland-pickups");
    expect(publicSlugRedirect("/project/server-incognito-indolestic")).toBe("/project/server-incognito");
    expect(publicSlugRedirect("/project/angry-mortgage-podcast-indolestic-marv")).toBe("/podcast");
    expect(publicSlugRedirect("/release/collection-2-straightdizzy-indolestic")).toBe("/discover.html");
  });
  it("does not name Kid Logi or the World Cup campaign", () => {
    const raw = readFileSync("public/case-studies.json", "utf8");
    expect(raw).not.toMatch(/Kid Logi|World Cup Anthem/i);
  });
  it("credits FUS to Rhozeland only", () => {
    // The Work card and the project page both read this archive credit.
    const archive = JSON.parse(readFileSync("public/portfolio-projects.json", "utf8"));
    expect(archive.find((row: { slug: string }) => row.slug === "fus")?.artist).toBe("Rhozeland");
    expect(JSON.parse(readFileSync("public/home-projects.json", "utf8")).find((row: { title: string }) => row.title === "FUS")?.artist).toBe("Rhozeland");
    for (const file of ["discover.html", "public/discover.html", "public/discover/index.html", "public/work/index.html"]) {
      const html = readFileSync(file, "utf8");
      const card = html.match(/href="\/project\/fus"[\s\S]*?<\/a>/)?.[0] || "";
      expect(card).toContain('data-artist="Rhozeland"');
      expect(card).toContain(">Rhozeland</p>");
      expect(card).not.toMatch(/Straightdizzy|Roosevelth|MARV|Michael/);
    }
  });
  it("keeps The Catacombs off the public case file and sends the old address to Discover", () => {
    // The session, its episode titles, and the cover path must not remain in the case file.
    const raw = readFileSync("public/case-studies.json", "utf8");
    expect(raw).not.toMatch(/catacomb/i);
    expect(PROJECTS_GONE.has("the-catacombs")).toBe(true);
    expect(PROJECTS_GONE.has("saunoa")).toBe(true);
    expect(PROJECTS_GONE.has("toronto-wholesale-meats")).toBe(true);
    expect(raw).not.toMatch(/saunoa|wholesale meats/i);
  });
});

describe("RhozeOS stamp", () => {
  const base = "https://rhozeland.lovable.app";
  const mint = "7khGn21aGKKAPi1LZF5EsdECdtyDcnYHtMKELrZDpump";
  it("shows no stamp without a real mint or signature", () => {
    expect(rhozeosStamp(undefined, base)).toBeNull();
    expect(rhozeosStamp({}, base)).toBeNull();
    expect(rhozeosStamp({ mint: "TBD", network: "Solana" }, base)).toBeNull();
    expect(rhozeosStamp({ mint: "0xnot-a-solana-address-0000000000000000" }, base)).toBeNull();
  });
  it("links a real mint to RhozeOS and Solana Explorer", () => {
    const s = rhozeosStamp({ mint }, base)!;
    expect(s.pitchUrl).toBe("https://rhozeland.lovable.app/pitch");
    expect(s.explorerUrl).toBe(`https://explorer.solana.com/address/${mint}`);
    expect(s.network).toBe("Solana");
    expect(shortKey(mint)).toBe("7khG…pump");
  });
  it("never sends the RhozeOS button to another site", () => {
    expect(rhozeosStamp({ mint, pitchUrl: "https://example.com/pitch" }, base)!.pitchUrl).toBe("https://rhozeland.lovable.app/pitch");
    expect(rhozeosStamp({ mint, pitchUrl: "https://rhozeland.lovable.app/pitch?p=1" }, base)!.pitchUrl).toBe("https://rhozeland.lovable.app/pitch?p=1");
  });
  it("only stamps projects whose record is well formed, and the $RHOZE mint at most once", () => {
    const studies = JSON.parse(readFileSync("public/case-studies.json", "utf8")).caseStudies;
    const archive = JSON.parse(readFileSync("public/portfolio-projects.json", "utf8"));
    const records = [...studies, ...archive].filter((p: { rhozeos?: unknown }) => p.rhozeos).map((p: { rhozeos: { mint?: string } }) => p.rhozeos);
    for (const r of records) expect(rhozeosStamp(r, base)).not.toBeNull();
    expect(records.filter((r) => r.mint === mint).length).toBeLessThanOrEqual(1);
  });
});

describe("work grid", () => {
  const rows = [{ slug: "a", category: "Commercials", sort: "2025-08-22" }, { slug: "b", category: "Films", sort: "2026-07-01" }, { slug: "c", category: "Events & Experiences", sort: "2026-11-25" }, { slug: "d", category: "Events & Experiences", sort: "2023-06-23" }];
  it("shows everything under All, newest first, and only the chosen category otherwise", () => {
    expect(filterWork(rows, "All").map((r) => r.slug)).toEqual(["c", "b", "a", "d"]);
    expect(filterWork(rows, "Events & Experiences").map((r) => r.slug)).toEqual(["c", "d"]);
    expect(filterWork(rows, "Commercials").map((r) => r.slug)).toEqual(["a"]);
    expect([...WORK_CATEGORIES]).toEqual(["Commercials", "Films", "Events & Experiences"]);
    expect(filterWork([{ slug: "m", category: "music", sort: "2026-01-01" }], "Films").map((r) => r.slug)).toEqual(["m"]);
  });
  it("plays a hover clip only when the project has one, and renders only https event links", () => {
    expect(hoverClip({ video: "/videos/x.mp4", loop: true })).toBe("/videos/x.mp4");
    expect(hoverClip({ video: "/videos/full.mp4" })).toBe("");
    expect(hoverClip({ clip: "/videos/c.mp4", video: "/videos/full.mp4" })).toBe("/videos/c.mp4");
    expect(eventLinksOf({ eventLinks: [{ label: "Event page", href: "https://luma.com/x" }, { label: "Bad", href: "javascript:alert(1)" }] })).toEqual([{ label: "Event page", href: "https://luma.com/x" }]);
    expect(eventLinksOf(null)).toEqual([]);
  });
});
