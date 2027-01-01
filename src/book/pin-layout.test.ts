import { describe, expect, it } from "vitest";
import { pinOffsets, pinsOverlap, type PinBox } from "./pin-layout";

function apply(boxes: PinBox[], offsets: { x: number; y: number }[]) {
  return boxes.map((box, index) => ({ ...box, x: box.x + offsets[index].x, y: box.y + offsets[index].y }));
}

describe("session map pin spacing", () => {
  it("separates the Your space and NETWRTH pins measured at 390px", () => {
    const boxes = [
      { x: 137, y: 350, w: 58, h: 52 },
      { x: 80, y: 627, w: 90, h: 52 },
      { x: 178, y: 578, w: 138, h: 52 },
    ];
    expect(pinsOverlap(boxes, 18)).toBe(true);
    const next = apply(boxes, pinOffsets(boxes));
    expect(pinsOverlap(next, 12)).toBe(false);
  });

  it("leaves pins alone when they already have a gap", () => {
    const boxes = [
      { x: 20, y: 20, w: 80, h: 52 },
      { x: 20, y: 120, w: 80, h: 52 },
    ];
    expect(pinOffsets(boxes)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }]);
  });
});
