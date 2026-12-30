import { describe, expect, it } from "vitest";
import { formatDay, phaseProgress, projectMetrics } from "./workspace-metrics";
import { attachmentKind, canPostMessage, groupMessages, parseShare, shareLinkBody } from "./message-model";
import { boardItemType, canEditBoard, cardsOverlap, demoMoodBoard, isStoredMedia, nextBoardSlot, removedBoardIds } from "./board-store";

describe("overview metrics", () => {
  it("hides metrics that have no source rows and never invents a count", () => {
    expect(projectMetrics({})).toEqual([]);
    const cards = projectMetrics({
      deliverables: [{ status: "in_review" }],
      versions: [{ version: 2 }],
      files: [{ is_folder: true }, { is_folder: false }],
      invoices: [{ status: "unpaid", amount_cents: 250000 }],
      calls: [{ slot_start: "2027-01-08T20:00:00.000Z" }],
      now: new Date("2027-02-01T12:00:00"),
    });
    expect(cards.map((card) => card.id)).toEqual(["deliverables", "revisions", "files", "calls", "payment"]);
    expect(cards.find((card) => card.id === "revisions")?.value).toBe("1");
    expect(cards.find((card) => card.id === "files")?.value).toBe("1");
    expect(cards.find((card) => card.id === "calls")?.value).toBe("Jan 8, 3:00 PM");
    expect(cards.some((card) => /roi/i.test(card.label))).toBe(false);
    expect(phaseProgress([{ status: "done" }, { status: "upcoming" }], true)?.label).toBe("1 of 2");
    expect(phaseProgress([{ status: "done" }, { status: "upcoming" }], false)?.label).toBe("0 of 2");
    expect(formatDay("2027-02-12")).toBe("Feb 12, 2027");
  });
});

describe("messages", () => {
  it("groups by day and sender, and only lets a signed-in reader post", () => {
    const grouped = groupMessages([
      { id: "1", body: "Hello", mine: false, created_at: "2026-12-28T15:00:00.000Z", name: "Rhozeland" },
      { id: "2", body: "Thanks", mine: true, created_at: "2026-12-29T15:00:00.000Z", name: "You" },
      { id: "3", body: "One more", mine: true, created_at: "2026-12-29T15:01:00.000Z", name: "You" },
    ], new Date("2026-12-29T18:00:00.000Z"));
    expect(grouped.filter((item) => item.kind === "day").map((item) => item.kind === "day" && item.label)).toEqual(["Yesterday", "Today"]);
    const mine = grouped.find((item) => item.kind === "cluster" && item.mine);
    expect(mine && mine.kind === "cluster" ? mine.rows.length : 0).toBe(2);
    expect(canPostMessage({ signedIn: false, reader: true, body: "Hi", hasFile: false })).toBe(false);
    expect(canPostMessage({ signedIn: true, reader: false, body: "Hi", hasFile: false })).toBe(false);
    expect(canPostMessage({ signedIn: true, reader: true, body: "", hasFile: true })).toBe(true);
    expect(attachmentKind("night/open.jpg")).toBe("image");
    expect(attachmentKind("night/cut.mp4")).toBe("video");
    const body = shareLinkBody("board", "Night Drive", "/workspace/preview?tab=board");
    expect(parseShare(body)).toEqual({ kind: "board", label: "Night Drive", href: "/workspace/preview?tab=board" });
  });
});

describe("board persistence", () => {
  it("lets a project reader edit and deletes cards that left the board", () => {
    expect(canEditBoard({ signedIn: true, reader: true })).toBe(true);
    expect(canEditBoard({ signedIn: true, reader: false })).toBe(false);
    expect(canEditBoard({ signedIn: false, reader: true })).toBe(false);
    expect(boardItemType("shape")).toBe("note");
    expect(boardItemType("image")).toBe("image");
    expect(removedBoardIds(["a", "b", "c"], ["a", "c"])).toEqual(["b"]);
    expect(isStoredMedia("rel/board-1.jpg")).toBe(true);
    expect(isStoredMedia("blob:https://local/1")).toBe(false);
    const sample = demoMoodBoard();
    expect(sample.some((card, i) => sample.slice(i + 1).some((other) => cardsOverlap(card, other)))).toBe(false);
    expect(nextBoardSlot(3).y).toBeGreaterThan(nextBoardSlot(0).y);
  });
});
