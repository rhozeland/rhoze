import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { SHOWCASE, showcaseFor } from "./showcase";

describe("content day showcase", () => {
  it("features the named content pulls with site covers", () => {
    const titles = SHOWCASE.map((item) => item.title);
    expect(titles).toEqual(expect.arrayContaining(["Collectors Vault", "Café Drambuie", "eBay Live", "Next Stop Japan", "Rising Phoenix", "Lucky Charm", "FATE"]));
    for (const item of SHOWCASE) {
      expect(item.cover.startsWith("/covers/") || item.cover.startsWith("/projects/") || item.cover.startsWith("/media/")).toBe(true);
      expect(item.line.toLowerCase()).not.toContain("music video");
    }
  });

  it("changes the set when the client asks for events or audio", () => {
    expect(showcaseFor({ event: true }).every((item) => item.tags.includes("event"))).toBe(true);
    expect(showcaseFor({ audio: true }).some((item) => item.slug === "holy-water-cozal")).toBe(true);
    expect(showcaseFor({}).length).toBeGreaterThan(3);
  });

  it("keeps the booking copy free of the banned phrase", () => {
    const page = readFileSync("src/book/BookPage.tsx", "utf8");
    expect(page).toContain("Book a content session");
    expect(page).toContain("One sitting. Photos, video and audio, shot by people who know the angles and the trends.");
    expect(page).toContain("Founder · Director & content shooter");
    expect(page).toContain("From ${cad(fromCents)}");
    expect(page).toContain("Pick a package to see open times.");
    expect(page).toContain("Shoot at your own address. No studio room, and no room charge.");
    expect(page).toContain("Create account & send request");
    expect(readFileSync("src/book/SpotMap.tsx", "utf8")).toContain("rz-map-thumb");
    expect(readFileSync("src/book/book.css", "utf8")).toContain(".leaflet-container .rz-map-thumb img");
    expect(readFileSync("src/book/book.css", "utf8")).toContain("object-fit: cover");
    expect(page).toContain("Already have an account? Sign in");
    expect(page).toContain("awaitingConfirm");
    expect(page).not.toContain("Sign in to send this. Your choices stay here.");
    expect(page).toContain("location_address");
    expect(page).not.toContain("More creators can be added here later");
    expect(page).not.toContain("Shoots the content session");
    expect(page.toLowerCase()).not.toContain("music video");
  });
});
