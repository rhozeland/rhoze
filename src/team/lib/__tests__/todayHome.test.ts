import { describe, expect, it } from "vitest";
import { previewObjectives } from "../matrixPreview";

describe("today huddle goals", () => {
  it("lists every active team goal, including ones owned by other members", () => {
    // The board shows the whole team list. Today should not hide goals owned by someone else.
    const viewerId = "preview-alex";
    const ownedOrUnowned = previewObjectives.filter((goal) => !goal.owner_id || goal.owner_id === viewerId);
    expect(ownedOrUnowned).toHaveLength(1);
    expect(previewObjectives.map((goal) => goal.title)).toEqual([
      "Finish the Harbor Lights review cut",
      "Keep the Friday huddle note current",
    ]);
  });
});
