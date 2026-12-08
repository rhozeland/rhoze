import { describe, expect, it } from "vitest";
import { SAMPLE_PERKS, canRedeem, redeemBlocker } from "./redeem";

const perk = { id: "x", name: "X", cost: 1000, description: "", sample: true as const };
describe("redeeming perks", () => {
  it("allows a perk only when the balance covers its cost", () => {
    expect(canRedeem(1000, perk)).toBe(true);
    expect(canRedeem(999, perk)).toBe(false);
    expect(canRedeem(null, perk)).toBe(false);
  });
  it("tells the user how many points are missing", () => {
    expect(redeemBlocker(400, perk, true)).toBe("You need 600 more points.");
    expect(redeemBlocker(5000, perk, true)).toBe("");
    expect(redeemBlocker(5000, perk, false)).toBe("Sign in to redeem.");
  });
  it("labels every perk as a sample and never states a cash value", () => {
    for (const p of SAMPLE_PERKS) {
      expect(p.sample).toBe(true);
      expect(`${p.name} ${p.description}`).not.toMatch(/\$|cash|worth|value|return|profit/i);
    }
  });
});
