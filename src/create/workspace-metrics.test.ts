import { describe, expect, it } from "vitest";
import { nextDeadlineLabel, projectMetrics } from "./workspace-metrics";
import { attachmentKind, canPostMessage, groupMessages, shareLinkBody } from "./message-model";
import { boardItemType, canEditBoard, isStoredMedia, removedBoardIds } from "./board-store";

describe("overview metrics", () => {
  it("hides metrics that have no source rows and never invents a count", () => {
    expect(projectMetrics({})).toEqual([]);
    const cards = projectMetrics({
      phases: [
        { status: "done", due_on: "2027-01-22" },
        { status: "upcoming", due_on: "2027-02-12" },
      ],
      files: [{ is_folder: true }, { is_folder: false }],
      invoices: [{ status: "unpaid", amount_cents: 250000 }],
      now: new Date("2027-02-01T12:00:00"),
    });
    expect(cards.map((card) => card.id)).toEqual(["progress", "deadline", "files", "payment"]);
    expect(cards.find((card) => card.id === "progress")?.value).toBe("1 of 2");
    expect(cards.find((card) => card.id === "files")?.value).toBe("1");
    expect(cards.some((card) => /roi/i.test(card.label))).toBe(false);
    expect(nextDeadlineLabel([{ status: "upcoming", due_on: "2027-02-12" }], new Date("2027-02-01T12:00:00"))).toBe("11 days left");
  });
});

describe("messages", () => {
  it("groups by day and only lets a signed-in reader post", () => {
    const grouped = groupMessages([
      { id: "1", body: "Hello", mine: false, created_at: "2026-12-28T15:00:00.000Z" },
      { id: "2", body: "Thanks", mine: true, created_at: "2026-12-29T15:00:00.000Z" },
    ], new Date("2026-12-29T18:00:00.000Z"));
    expect(grouped.filter((item) => item.kind === "day").map((item) => item.kind === "day" && item.label)).toEqual(["Yesterday", "Today"]);
    expect(canPostMessage({ signedIn: false, reader: true, body: "Hi", hasFile: false })).toBe(false);
    expect(canPostMessage({ signedIn: true, reader: false, body: "Hi", hasFile: false })).toBe(false);
    expect(canPostMessage({ signedIn: true, reader: true, body: "", hasFile: true })).toBe(true);
    expect(attachmentKind("night/open.jpg")).toBe("image");
    expect(attachmentKind("night/cut.mp4")).toBe("video");
    expect(shareLinkBody("board", "Night Drive")).toBe("Board: Night Drive");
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
  });
});
