import { describe, expect, it } from "vitest";
import { OWNER_KEY, groupApplications, inviteLink, normalizeRoster, roleChoices, rosterStatus, walletError } from "./team-roster";

describe("team roster", () => {
  it("accepts an empty wallet or a base58 Solana address and rejects anything else", () => {
    expect(walletError("")).toBe("");
    expect(walletError("4Nd1mYQzvgV8Vr3Z3nYb2f1Q9i1r8oQ5k7uJxk3mWz7B")).toBe("");
    expect(walletError("0x52908400098527886E0F7030069857D2E4169EE7")).not.toBe("");
    expect(walletError("short")).not.toBe("");
    expect(walletError("4Nd1mYQzvgV8Vr3Z3nYb2f1Q9i1r8oQ5k7uJxk3mWz7O")).not.toBe(""); // O is not base58
  });

  it("only counts as complete when splits total exactly 100", () => {
    const base = normalizeRoster([{ key: OWNER_KEY, split: 60 }, { key: "a", split: 30 }], ["a"]);
    expect(rosterStatus(base)).toMatchObject({ total: 90, remaining: 10, complete: false });
    base[1].split = 40;
    expect(rosterStatus(base)).toMatchObject({ total: 100, remaining: 0, complete: true });
    base[1].split = 45;
    expect(rosterStatus(base).complete).toBe(false);
  });

  it("is not complete while a wallet is malformed", () => {
    const list = normalizeRoster([{ key: OWNER_KEY, split: 100, wallet: "nope" }], []);
    expect(rosterStatus(list).complete).toBe(false);
  });

  it("keeps the owner first, drops removed people and never stores names or emails", () => {
    const list = normalizeRoster([{ key: "gone", split: 50, email: "x@example.com" }, { key: "a", role: "Editor", state: "joined", email: "a@example.com", name: "A" }], ["a", "b"]);
    expect(list.map((e) => e.key)).toEqual([OWNER_KEY, "a", "b"]);
    expect(list[0].state).toBe("joined");
    expect(list[1]).toEqual({ key: "a", role: "Editor", wallet: "", split: 0, state: "joined" });
    expect(list[2].state).toBe("pending");
    expect(JSON.stringify(list)).not.toMatch(/example\.com/);
  });

  it("builds invite links only for published projects", () => {
    expect(inviteLink("https://rhozeland.com", "my-project", "k1")).toBe("https://rhozeland.com/release/my-project?invite=k1");
    expect(inviteLink("https://rhozeland.com", "", "k1")).toBe("");
  });

  it("offers the project's role names once each", () => {
    expect(roleChoices([{ name: "Editor" }, { name: " Editor " }, { name: "" }, { name: "Model" }])).toEqual(["Editor", "Model"]);
  });

  it("groups applications by role and hides declined ones, saved or on this device", () => {
    const apps = [
      { id: "1", role_index: 1, role_name: "Model", name: "A", status: "applied" },
      { id: "2", role_index: 0, role_name: "Editor", name: "B", status: "hired" },
      { id: "3", role_index: 0, role_name: "Editor", name: "C", status: "declined" },
      { id: "4", role_index: 1, role_name: "Model", name: "D", status: "applied" },
    ];
    const groups = groupApplications(apps, ["4"]);
    expect(groups.map((g) => [g.role, g.list.map((a) => a.id)])).toEqual([["Editor", ["2"]], ["Model", ["1"]]]);
  });
});
