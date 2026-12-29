import { describe, it, expect } from "vitest";
import { slotsForDay, canPayWithCredits, isHoliday } from "./call-slots";

const now = new Date("2026-10-20T12:00:00Z");
describe("project call slots", () => {
  it("offers 20-minute weekday slots inside Toronto business hours", () => {
    const s = slotsForDay("2026-10-22", [], now); // Thursday
    expect(s[0].toISOString()).toBe("2026-10-22T13:30:00.000Z"); // 9:30 Toronto
    expect(s.at(-1)?.toISOString()).toBe("2026-10-22T20:30:00.000Z"); // 4:30 Toronto
    expect(s.length).toBe(22);
  });
  it("hides slots under 24 hours notice", () => {
    expect(slotsForDay("2026-10-20", [], now).length).toBe(0);
  });
  it("hides booked slots", () => {
    expect(slotsForDay("2026-10-22", ["2026-10-22T13:30:00Z"], now)[0].toISOString()).toBe("2026-10-22T13:50:00.000Z");
  });
  it("closes weekends, New Year's Day, and New Year's Eve evening", () => {
    expect(slotsForDay("2026-10-24", [], now).length).toBe(0);
    expect(isHoliday("2027-01-01")).toBe(true);
    expect(slotsForDay("2027-01-01", [], new Date("2026-12-20T12:00:00Z")).length).toBe(0);
    const eve = slotsForDay("2026-12-31", [], new Date("2026-12-20T12:00:00Z"));
    expect(eve.length).toBeGreaterThan(0);
    expect(eve.every((slot) => slot.toISOString() < "2026-12-31T17:00:00.000Z")).toBe(true);
  });
  it("requires enough credits to pay", () => {
    expect(canPayWithCredits(0, 1)).toBe(false);
    expect(canPayWithCredits(1, 1)).toBe(true);
  });
});
