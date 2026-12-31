import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  allowedPitchUrl,
  clientVisibleAudience,
  hmacHex,
  mapRewardsLedger,
  parseCompleteBody,
  pathInProject,
  snapshotFile,
  verifyBodyHmac,
} from "./handoff-connect";
import { buildSnapshot, type HandoffTicks } from "./handoff-contract";

describe("rhoze app handoff connect", () => {
  it("reads Rhoze points from the member ledger amounts", () => {
    const mapped = mapRewardsLedger([
      { kind: "release_published", amount: 500, ref_id: "rel-1", created_at: "2026-12-01" },
      { kind: "project_like", amount: 10, ref_id: "like-1", created_at: "2026-12-02" },
    ]);
    expect(mapped.balance).toBe(510);
    expect(mapped.recent[0]).toEqual({ kind: "release_published", points: 500, reference: "rel-1", created_at: "2026-12-01" });
  });

  it("keeps private storage paths out of the snapshot file list", () => {
    expect(snapshotFile({ id: "f1", name: "cut.mov", kind: "deliverable", url: "rel-1/cut.mov" })).toEqual({
      id: "f1", name: "cut.mov", kind: "deliverable",
    });
    const ticks: HandoffTicks = { roadmap: false, team: false, files: ["f1"], payments: false, goalCad: null, deadline: null, backersGet: "" };
    const snap = buildSnapshot({
      release_id: "rel-1", title: "Night Drive", making: "A film.", creator_name: "Ada",
      cover_url: "https://rhozeland.com/c.jpg", categories: [],
      phases: [], team: [], payments: [],
      files: [{ id: "f1", name: "cut.mov", url: "rel-1/cut.mov", kind: "deliverable" }],
    }, ticks);
    expect(JSON.stringify(snap.files)).not.toContain("rel-1/cut.mov");
    expect(snap.files[0]).toEqual({ id: "f1", name: "cut.mov", kind: "deliverable" });
  });

  it("accepts the Rhoze HMAC of the raw body and rejects a changed secret", async () => {
    const raw = JSON.stringify({ email: "ada@example.com" });
    const header = await hmacHex("shared-secret", raw);
    expect(await verifyBodyHmac("shared-secret", raw, header)).toBe(true);
    expect(await verifyBodyHmac("other-secret", raw, header)).toBe(false);
    expect(await verifyBodyHmac("shared-secret", raw + " ", header)).toBe(false);
  });

  it("only writes back an https Rhoze pitch URL", () => {
    expect(allowedPitchUrl("https://rhozeland.app/pitch/abc-123")).toBe("https://rhozeland.app/pitch/abc-123");
    expect(allowedPitchUrl("https://evil.example/pitch/abc-123")).toBe("");
    expect(allowedPitchUrl("http://rhozeland.app/pitch/abc-123")).toBe("");
  });

  it("reads the live publish payload and optional identity fields", () => {
    expect(parseCompleteBody({ pitch_id: "p1", pitch_url: "https://rhozeland.app/pitch/p1" })).toMatchObject({
      pitch_id: "p1",
      pitch_url: "https://rhozeland.app/pitch/p1",
    });
    expect(parseCompleteBody({ source_ref: "rel-1", email: "Ada@Example.com" }).email).toBe("ada@example.com");
  });

  it("hides team-only files and paths that walk out of the project", () => {
    expect(clientVisibleAudience("team")).toBe(false);
    expect(clientVisibleAudience("team_and_client")).toBe(true);
    expect(pathInProject("rel-1/cut.mov", "rel-1")).toBe(true);
    expect(pathInProject("rel-1/../other/cut.mov", "rel-1")).toBe(false);
  });

  it("points the new functions at the member ledger and the shared HMAC header", () => {
    const create = readFileSync("supabase/functions/handoff-create/index.ts", "utf8");
    const files = readFileSync("supabase/functions/handoff-files/index.ts", "utf8");
    const complete = readFileSync("supabase/functions/handoff-complete/index.ts", "utf8");
    const points = readFileSync("supabase/functions/points-snapshot/index.ts", "utf8");
    expect(create).toContain("user_rewards_ledger");
    expect(create).not.toContain("rz_points_ledger");
    // Send an update must mint a new token instead of bouncing back to the old pitch URL.
    expect(create).not.toContain("already: true");
    expect(files).toContain("verifyHandoff");
    expect(files).toContain("createSignedUrl");
    expect(complete).toContain("X-Rhozeos-Signature");
    expect(complete).toContain("pitch_id");
    expect(points).toContain("user_rewards_ledger");
    expect(points).toContain("X-Rhozeos-Signature");
    expect(points).not.toContain("$RHOZE");
  });
});
