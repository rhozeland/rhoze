import { describe, expect, it } from "vitest";
import { formatDate, formatMonth, isEmptyPayStub, latestRealPayStub, parseCalendarDate, stubGrossCents, stubNetCents, torontoToday, withStubAmounts } from "../format";

describe("calendar dates in a negative UTC offset", () => {
  it("keeps a stored pay period on the same calendar day", () => {
    // America/Toronto is behind UTC, so Date.parse('2026-12-16') used to show Dec 15.
    expect(formatDate("2026-12-16")).toBe("Dec 16, 2026");
    expect(formatDate("2026-12-29")).toBe("Dec 29, 2026");
    expect(formatDate("2027-01-01")).toBe("Jan 1, 2027");
  });

  it("keeps finance as-of dates on the stored day", () => {
    expect(formatDate("2026-12-15")).toBe("Dec 15, 2026");
    expect(formatDate("2026-12-15T00:00:00.000Z")).toBe("Dec 15, 2026");
  });

  it("reads the local year from a January pay date", () => {
    expect(parseCalendarDate("2027-01-01")?.getFullYear()).toBe(2027);
    expect(parseCalendarDate("2027-01-01")?.getDate()).toBe(1);
  });
});

describe("finance month labels", () => {
  it("shows Dec 2026 instead of 2026-12", () => {
    expect(formatMonth("2026-12")).toBe("Dec 2026");
  });
});

describe("paystub net fallback", () => {
  it("uses net_amount dollars when net_cents is still 0", () => {
    expect(stubNetCents({ net_cents: 0, net_amount: 1250.5 })).toBe(125050);
  });
  it("keeps net_cents when the stub already stored cents", () => {
    expect(stubNetCents({ net_cents: 8800, net_amount: 1 })).toBe(8800);
  });
  it("uses gross_amount dollars when gross_cents is still 0", () => {
    expect(stubGrossCents({ gross_cents: 0, gross_amount: 268.75 })).toBe(26875);
  });
  it("fills cents from the dollar columns on older stubs", () => {
    expect(withStubAmounts({ gross_cents: 0, gross_amount: 100, net_cents: 0, net_amount: 80 })).toMatchObject({
      gross_cents: 10000,
      net_cents: 8000,
    });
  });
});

describe("Toronto calendar day", () => {
  it("keeps a Toronto evening on the same local date", () => {
    // 8pm Toronto on Dec 29 is already Dec 30 in UTC.
    expect(torontoToday(new Date("2026-12-30T01:00:00.000Z"))).toBe("2026-12-29");
  });
});

describe("empty paystubs", () => {
  it("treats a zero stub with no pay period as empty", () => {
    expect(isEmptyPayStub({ net_cents: 0, net_amount: 0, gross_cents: 0, timesheet_period_id: null })).toBe(true);
  });

  it("skips an empty latest stub and returns the older real one", () => {
    const stubs = [
      { id: "empty", net_cents: 0, net_amount: 0, gross_cents: 0, timesheet_period_id: null },
      { id: "real", net_cents: 125000, net_amount: 1250, gross_cents: 150000, timesheet_period_id: "period-1" },
    ];
    expect(latestRealPayStub(stubs)?.id).toBe("real");
  });

  it("returns null when every stub is empty", () => {
    expect(latestRealPayStub([{ net_cents: 0, gross_cents: 0 }])).toBeNull();
  });
});
