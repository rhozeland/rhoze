import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mediaObjectPath } from "./media";

describe("content day media paths", () => {
  it("keeps seeded partner photos on static public assets", () => {
    expect(mediaObjectPath("/book/3xsr-control.webp")).toBeNull();
    expect(mediaObjectPath("/images/team-michael.webp")).toBeNull();
    expect(mediaObjectPath("https://example.com/room.jpg")).toBeNull();
  });

  it("reads a private bucket path from a stored value or an old public URL", () => {
    expect(mediaObjectPath("spot-1/room.webp")).toBe("spot-1/room.webp");
    expect(mediaObjectPath("content-day-media/spot-1/room.webp")).toBe("spot-1/room.webp");
    expect(mediaObjectPath("https://xyz.supabase.co/storage/v1/object/public/content-day-media/spot-1/room.webp")).toBe("spot-1/room.webp");
  });

  it("keeps the media bucket private and the revenue query free of nested aggregates", () => {
    const original = readFileSync("supabase/migrations/20270103000000_content_day.sql", "utf8");
    const followup = readFileSync("supabase/migrations/20270104000000_content_day_followup.sql", "utf8");
    for (const sql of [original, followup]) {
      expect(sql).toContain("'content-day-media', 'content-day-media', false");
      expect(sql).toContain("with totals as");
      expect(sql).not.toMatch(/jsonb_agg\([\s\S]*sum\(/);
    }
    expect(readFileSync("src/team/pages/SpotEditor.tsx", "utf8")).not.toContain("getPublicUrl");
  });
});
