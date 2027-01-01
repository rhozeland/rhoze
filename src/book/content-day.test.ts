import { describe, expect, it } from "vitest";
import { STARTER_CATALOG, firstOpenDay, openSlots, quotePrice, torontoToUtc } from "./content-day";

describe("content day pricing and slots", () => {
  it("starts the base day at $150 and adds extras", () => {
    const pack = STARTER_CATALOG.packages[0];
    const spot = STARTER_CATALOG.spots[0];
    const creator = STARTER_CATALOG.creators[0];
    const base = quotePrice(STARTER_CATALOG, pack.id, spot.id, creator.id, []);
    expect(base?.lines.some((line) => line.label === "Studio room at 3XSR · 2 hrs · $80")).toBe(true);
    expect(base?.subtotal_cents).toBe(15000 + 8000);
    expect(base?.hst_cents).toBe(2990);
    expect(base?.total_cents).toBe(25990);
    expect(base?.deposit_cents).toBe(12995);
    const onLocation = quotePrice(STARTER_CATALOG, pack.id, null, creator.id, []);
    expect(onLocation?.lines.some((line) => line.label.includes("on location"))).toBe(true);
    expect(onLocation?.lines.some((line) => /studio room/i.test(line.label))).toBe(false);
    expect(onLocation?.subtotal_cents).toBe(15000);
    expect(onLocation?.lines.find((line) => line.label.includes("on location"))?.cents).toBe(0);
    const reel = STARTER_CATALOG.extras.find((row) => row.pricing === "reel")!;
    const withReels = quotePrice(STARTER_CATALOG, pack.id, spot.id, creator.id, [{ id: reel.id, qty: 4 }]);
    expect(withReels?.subtotal_cents).toBe(15000 + 8000 + 3 * 7500 + 6000);
    const audio = STARTER_CATALOG.extras.find((row) => row.pricing === "hourly")!;
    const withAudio = quotePrice(STARTER_CATALOG, pack.id, spot.id, creator.id, [{ id: audio.id, qty: 1 }]);
    expect(withAudio?.lines.some((line) => line.label.includes("2h") && line.cents === 15000)).toBe(true);
    const rush = STARTER_CATALOG.extras.find((row) => row.pricing === "percent")!;
    const withRush = quotePrice(STARTER_CATALOG, pack.id, spot.id, creator.id, [{ id: rush.id, qty: 1 }]);
    expect(withRush?.subtotal_cents).toBe(Math.round((15000 + 8000) * 1.25));
  });

  it("keeps partner spots ready for the booking map", () => {
    expect(STARTER_CATALOG.spots.map((spot) => spot.name)).toEqual(["3XSR", "NETWRTH"]);
    expect(STARTER_CATALOG.spots[0].address).toContain("10330 Yonge");
    expect(STARTER_CATALOG.spots[1].address).toContain("300 New Toronto");
    expect(STARTER_CATALOG.spots[1].source_note).toContain("@netwrth.wrld");
    expect(STARTER_CATALOG.spots[1].hours_note).toBe("Sessions by appointment. Times are confirmed when you book.");
    expect(STARTER_CATALOG.spots.every((spot) => !/example weekday|source:/i.test(spot.hours_note || ""))).toBe(true);
    expect(STARTER_CATALOG.spots.every((spot) => spot.room_rate_cents === 4000)).toBe(true);
    for (const spot of STARTER_CATALOG.spots) {
      expect(spot.room_rate_cents).toBe(4000);
      expect(spot.photos.length).toBeGreaterThan(0);
      expect(spot.pin_approximate).toBe(false);
    }
    expect(STARTER_CATALOG.packages[0].price_cents).toBe(15000);
    expect(STARTER_CATALOG.packages.map((row) => row.name)).toEqual(["Entry", "Half day", "Full day"]);
    expect(STARTER_CATALOG.packages.map((row) => row.price_cents)).toEqual([15000, 35000, 65000]);
    expect(STARTER_CATALOG.creators).toHaveLength(1);
    expect(STARTER_CATALOG.creators[0].name).toBe("Michael Lé");
    expect(STARTER_CATALOG.creators[0].bio).toContain("Vibrant");
    expect(STARTER_CATALOG.creators[0].bio).not.toContain("More creators");
  });

  it("offers weekday slots that fit the package hours", () => {
    const monday = "2027-01-11";
    const slots = openSlots({
      catalog: STARTER_CATALOG,
      spotId: STARTER_CATALOG.spots[0].id,
      creatorId: STARTER_CATALOG.creators[0].id,
      hours: 2,
      day: monday,
      now: torontoToUtc(2027, 1, 4, 9, 0),
    });
    expect(slots.length).toBeGreaterThan(0);
    expect(slots[0].toISOString()).toBe(torontoToUtc(2027, 1, 11, 10, 0).toISOString());
    const sunday = openSlots({
      catalog: STARTER_CATALOG,
      spotId: STARTER_CATALOG.spots[0].id,
      creatorId: STARTER_CATALOG.creators[0].id,
      hours: 2,
      day: "2027-01-10",
      now: torontoToUtc(2027, 1, 4, 9, 0),
    });
    expect(sunday).toEqual([]);
  });

  it("skips closed weekend days when choosing the first open date", () => {
    const day = firstOpenDay({
      catalog: STARTER_CATALOG,
      spotId: STARTER_CATALOG.spots[0].id,
      creatorId: STARTER_CATALOG.creators[0].id,
      hours: 2,
      days: ["2027-01-02", "2027-01-03", "2027-01-04"],
      now: torontoToUtc(2027, 1, 1, 9, 0),
    });
    expect(day).toBe("2027-01-04");
  });
});
