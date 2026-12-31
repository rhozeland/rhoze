import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildSnapshot, type HandoffTicks } from "./handoff-contract";
import { listHandoffDownloads } from "./handoff-connect";
import { loopFor as pageLoopFor } from "@/components/LoopVideo";
import {
  loopFor,
  mapAttachmentFiles,
  mapOpenRoles,
  mapReleaseMilestones,
  mapTeamMembers,
  pickReleaseHero,
  releaseSummary,
} from "./handoff-snapshot";

const ticks: HandoffTicks = { roadmap: true, team: true, files: ["file-cut", "attachment-0"], payments: false, goalCad: null, deadline: null, backersGet: "" };

describe("handoff snapshot builder", () => {
  it("prefers the public description over the older making copy", () => {
    expect(releaseSummary({ description: "  Night shoot in Toronto.  ", making: "Reworded pitch." })).toBe("Night shoot in Toronto.");
    expect(releaseSummary({ description: "  ", making: "Older making text." })).toBe("Older making text.");
  });

  it("reads public milestones with status, funded percent, and order", () => {
    const rows = mapReleaseMilestones({
      jsonMilestones: [
        { title: "Cast", deliverable: "Lock talent", amount_cents: 20000 },
        { title: "Shoot", deliverable: "Picture lock", amount_cents: 30000 },
      ],
      paymentMilestones: [
        { title: "Cast", position: 0, status: "funded", due_date: "2026-12-01" },
        { title: "Shoot", position: 1, status: "planned", due_date: "2026-12-20" },
      ],
      workspaceMilestones: [],
    });
    expect(rows).toEqual([
      { title: "Cast", deliverable: "Lock talent", due_on: "2026-12-01", status: "funded", funded_percent: 100, order: 0 },
      { title: "Shoot", deliverable: "Picture lock", due_on: "2026-12-20", status: "planned", funded_percent: 0, order: 1 },
    ]);
    expect(JSON.stringify(rows)).not.toContain("20000");
  });

  it("falls back to release_milestones when the public JSON list is empty", () => {
    const rows = mapReleaseMilestones({
      jsonMilestones: [],
      paymentMilestones: [{ title: "Mix", position: 0, status: "paid", due_date: null }],
    });
    expect(rows[0]).toMatchObject({ title: "Mix", status: "paid", funded_percent: 100, order: 0 });
  });

  it("packs Model and Photographer as roles the app already reads", () => {
    expect(mapOpenRoles([{ name: "Model", count: 2 }, { name: "Photographer" }, { name: "  " }])).toEqual([
      { name: "Model", count: 2 },
      { name: "Photographer", count: 1 },
    ]);
    expect(mapTeamMembers(
      [{ id: "m1", display_name: "Sam" }],
      [{ key: "m1", role: "Editor" }],
    )).toEqual([{ name: "Sam", role: "Editor" }]);
  });

  it("sends the release cover when it exists, and the public hero loop when it does not", () => {
    expect(pickReleaseHero({
      release_id: "rel-1",
      cover_url: "https://rhozeland.com/cover.jpg",
      answers: { intro_video: { url: "https://rhozeland.com/intro.mp4" } },
    })).toEqual({
      cover_url: "https://rhozeland.com/cover.jpg",
      video_url: "https://rhozeland.com/intro.mp4",
      cover_fallback: false,
    });
    const fallback = pickReleaseHero({ release_id: "e8da6b36-d0c1-4f2c-a993-8edb59a0d168" });
    const loop = loopFor("e8da6b36-d0c1-4f2c-a993-8edb59a0d168");
    expect(loop).toBe(pageLoopFor("e8da6b36-d0c1-4f2c-a993-8edb59a0d168"));
    expect(fallback.cover_fallback).toBe(true);
    expect(fallback.video_url).toBe(`https://rhozeland.com/media/${loop}.mp4`);
    expect(fallback.cover_url).toBe(`https://rhozeland.com/media/${loop}-poster.jpg`);
  });

  it("builds a snapshot the Rhoze import map can fill", () => {
    const hero = pickReleaseHero({ release_id: "rel-blank" });
    const snap = buildSnapshot({
      release_id: "rel-blank",
      title: "Rhozeland 01",
      making: releaseSummary({ description: "The public line.", making: "The old line." }),
      creator_name: "Ada",
      cover_url: hero.cover_url,
      video_url: hero.video_url,
      cover_fallback: hero.cover_fallback,
      categories: [],
      phases: mapReleaseMilestones({ jsonMilestones: [{ title: "Cast", deliverable: "Lock talent" }] }),
      team: mapTeamMembers([{ id: "m1", display_name: "Sam" }], []),
      roles: mapOpenRoles([{ name: "Model" }, { name: "Photographer" }]),
      files: [
        { id: "file-cut", name: "cut.mov", kind: "deliverable" },
        ...mapAttachmentFiles([{ name: "brief.pdf", url: "https://rhozeland.com/brief.pdf", kind: "file" }]),
      ],
      payments: [],
      update: true,
    }, ticks);
    expect(snap.project.summary).toBe("The public line.");
    expect(snap.project.cover_fallback).toBe(true);
    expect(snap.project.video_url).toMatch(/^https:\/\/rhozeland.com\/media\/.+\.mp4$/);
    expect(snap.roadmap[0]).toMatchObject({ title: "Cast", order: 0, funded_percent: 0 });
    expect(snap.roles).toEqual([{ name: "Model", count: 1 }, { name: "Photographer", count: 1 }]);
    expect(snap.team).toEqual([{ name: "Sam", role: "Collaborator" }]);
    expect(snap.files.map((file) => file.id)).toEqual(["file-cut", "attachment-0"]);
    expect(snap.update).toBe(true);
    expect(snap.source_ref).toBe("rel-blank");
  });
});

describe("handoff files fixture", () => {
  it("signs a stored release file and keeps private paths off the packet", () => {
    // Fixture: one public cut and one team-only note. Only the ticked public file is signed.
    const stored = [
      { id: "file-cut", name: "cut.mov", kind: "deliverable", storage_path: "rel-1/cut.mov", size_bytes: 2048, audience: "public" },
      { id: "file-team", name: "notes.txt", kind: "reference", storage_path: "rel-1/notes.txt", size_bytes: 12, audience: "team" },
    ];
    const snapshotFiles = [{ id: "file-cut" }, { id: "file-team" }];
    const downloads = listHandoffDownloads(stored, snapshotFiles, "rel-1", (path) => `https://signed.example/${path}?token=fixture`);
    expect(downloads).toEqual([{
      id: "file-cut",
      name: "cut.mov",
      kind: "deliverable",
      size: 2048,
      url: "https://signed.example/rel-1/cut.mov?token=fixture",
      open_on_rhozeland: false,
    }]);
    expect(JSON.stringify(downloads)).not.toContain("notes.txt");
  });

  it("does not sign a path that walks out of the project", () => {
    const downloads = listHandoffDownloads(
      [{ id: "file-cut", name: "cut.mov", kind: "deliverable", storage_path: "rel-1/../other/cut.mov", size_bytes: 10, audience: "public" }],
      [{ id: "file-cut" }],
      "rel-1",
      (path) => `https://signed.example/${path}`,
    );
    expect(downloads[0].url).toBeNull();
    expect(downloads[0].open_on_rhozeland).toBe(true);
  });
});

describe("handoff-create update path", () => {
  it("issues a new token after import and reads the public release sources", () => {
    const create = readFileSync("supabase/functions/handoff-create/index.ts", "utf8");
    expect(create).not.toContain("already: true");
    expect(create).toContain("releaseSummary");
    expect(create).toContain("mapReleaseMilestones");
    expect(create).toContain("mapOpenRoles");
    expect(create).toContain("pickReleaseHero");
    expect(create).toContain("milestones,answers");
    const files = readFileSync("supabase/functions/handoff-files/index.ts", "utf8");
    expect(files).toContain("createSignedUrl");
  });
});
