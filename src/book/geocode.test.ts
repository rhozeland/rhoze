import { describe, expect, it, vi } from "vitest";
import { geocodeAddress } from "./geocode";

describe("partner address geocode", () => {
  it("reads the first Nominatim hit", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{ lat: "43.8791813", lon: "-79.4393057", display_name: "10330 Yonge Street" }],
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(geocodeAddress("10330 Yonge St, Richmond Hill")).resolves.toEqual({
      lat: 43.8791813,
      lng: -79.4393057,
      label: "10330 Yonge Street",
    });
    expect(String(fetchMock.mock.calls[0][0])).toContain("nominatim.openstreetmap.org");
    vi.unstubAllGlobals();
  });

  it("returns null when the address is blank or unmatched", async () => {
    await expect(geocodeAddress("  ")).resolves.toBeNull();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [] }));
    await expect(geocodeAddress("nowhere lane")).resolves.toBeNull();
    vi.unstubAllGlobals();
  });
});
