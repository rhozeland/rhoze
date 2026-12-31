import { describe, expect, it } from "vitest";
import { buildAccount, buildSnapshot, handoffRedirect, signHandoff, verifyHandoff, type HandoffClaims, type HandoffTicks } from "./handoff-contract";

const src = {
  release_id: "rel-1", title: "Night Drive", making: "A night film.", creator_name: "Ada",
  cover_url: "https://rhozeland.com/c.jpg", categories: ["Music"],
  phases: [{ title: "Edit", deliverable: "Cut", due_on: "2026-12-01", status: "planned", amount_cents: 90000 }],
  team: [{ name: "Sam", role: "Editor", email: "sam@example.com" }],
  files: [{ id: "f1", name: "ref.pdf", url: "https://rhozeland.com/ref.pdf", kind: "reference" }, { id: "f2", name: "final.mov", url: "https://rhozeland.com/f.mov", kind: "deliverable" }],
  payments: [{ label: "Deposit", status: "paid", paid_at: "2026-12-01", amount_cents: 100 }],
};
const ticks: HandoffTicks = { roadmap: true, team: true, files: ["f2"], payments: false, goalCad: 500, deadline: "2026-12-20", backersGet: "A credit on the film" };

describe("rhozeos handoff contract", () => {
  it("copies only ticked fields and drops pay from the roadmap", () => {
    const snap = buildSnapshot(src, ticks);
    expect(snap.roadmap).toEqual([{ title: "Edit", deliverable: "Cut", due_on: "2026-12-01", status: "planned", funded_percent: 0, order: 0 }]);
    expect(JSON.stringify(snap.roadmap)).not.toContain("90000");
    expect(snap.team).toEqual([{ name: "Sam", role: "Editor" }]);
    expect(JSON.stringify(snap.team)).not.toContain("sam@example.com");
    expect(snap.files.map((f) => f.id)).toEqual(["f2"]);
    expect(snap.files[0]).toMatchObject({ id: "f2", name: "final.mov", kind: "deliverable" });
    expect(snap.payments).toEqual([]);
  });
  it("marks payment history owner-private when ticked", () => {
    const snap = buildSnapshot(src, { ...ticks, payments: true });
    expect(snap.payments[0]).toMatchObject({ visibility: "owner", source: "square", amount_cents: 100 });
  });
  it("signs a token that fails after it expires or the secret changes", async () => {
    const claims: HandoffClaims = {
      iss: "rhozeland.com", aud: "rhozeos", sub: "user-1", email: "ada@example.com", email_verified: true,
      handoff_id: "h1", snapshot_hash: "abc", schema_version: 1, exp: Math.floor(Date.now() / 1000) + 60, jti: "h1",
    };
    const token = await signHandoff("secret", claims);
    expect(await verifyHandoff("secret", token)).toMatchObject({ email: "ada@example.com" });
    expect(await verifyHandoff("other", token)).toBeNull();
    const stale = await signHandoff("secret", { ...claims, exp: Math.floor(Date.now() / 1000) - 10 });
    expect(await verifyHandoff("secret", stale)).toBeNull();
  });
  it("sends the browser to the RhozeOS handoff path", () => {
    expect(handoffRedirect("https://rhozeland.app/", "a.b.c")).toBe("https://rhozeland.app/handoff?token=a.b.c");
  });
  it("carries the verified person, profile, and points without payroll fields", () => {
    const account = buildAccount({
      user_id: "user-1",
      email: "ada@example.com",
      name: "Ada",
      avatar_url: "https://rhozeland.com/a.jpg",
      bio: "Makes night films",
      website: "http://insecure.example",
      portfolio: "https://rhozeland.com/ada",
      handle: "@ada",
      instagram: "ada.film",
      ledger: [
        { kind: "complete_project", points: 80, reference: "rel-1", created_at: "2026-12-01" },
        { kind: "release_published", points: 500, reference: "rel-1", created_at: "2026-11-01" },
      ],
    });
    expect(account.points_balance).toBe(580);
    expect(account.rewards.recent).toHaveLength(2);
    expect(account.socials.website).toBe("");
    expect(account.socials.portfolio).toBe("https://rhozeland.com/ada");
    expect(account.socials.handle).toBe("ada");
    expect(account.avatar_url).toBe("https://rhozeland.com/a.jpg");
    const snap = buildSnapshot(src, ticks, account);
    expect(snap.account?.email).toBe("ada@example.com");
    expect(JSON.stringify(snap.account)).not.toContain("hourly");
    expect(JSON.stringify(snap.team)).not.toContain("sam@example.com");
  });
});
