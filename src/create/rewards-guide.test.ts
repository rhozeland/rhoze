import { describe, expect, it } from "vitest";
import { EARN_ACTIONS, REDEEM, passRanks } from "./rewards-guide";
import { REWARD_AMOUNTS } from "./Rewards";

describe("rewards guide", () => {
  it("lists only the four actions that award points", () => {
    expect(EARN_ACTIONS.map((a) => a.kind)).toEqual(["release_published", "role_application", "project_like", "project_payment"]);
    expect(REWARD_AMOUNTS).toMatchObject({ release_published: 500, role_application: 100, project_like: 25, project_payment_per_dollar: 1 });
  });
  it("names the pass ranks from the real level rules", () => {
    expect(passRanks()).toEqual([
      { title: "Newcomer", from: 1, to: 1, xp: 0 },
      { title: "Contributor", from: 2, to: 3, xp: 20 },
      { title: "Creator", from: 4, to: 6, xp: 100 },
      { title: "Builder", from: 7, to: 8, xp: 500 },
      { title: "Pro", from: 9, to: 10, xp: 1000 },
    ]);
  });
  it("marks anything not live as coming soon and has no placeholder perks", () => {
    expect(REDEEM.filter((r) => r.status === "live").map((r) => r.title)).toEqual(["Project call credits", "Send to your wallet"]);
    expect(REDEEM.filter((r) => r.status === "soon").every((r) => !r.href)).toBe(true);
    expect(JSON.stringify(REDEEM)).not.toMatch(/sample|studio|\$\d/i);
  });
});
