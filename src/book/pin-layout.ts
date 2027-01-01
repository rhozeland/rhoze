export type PinBox = { x: number; y: number; w: number; h: number };
export type PinOffset = { x: number; y: number };

function shifted(box: PinBox, offset: PinOffset): PinBox {
  return { x: box.x + offset.x, y: box.y + offset.y, w: box.w, h: box.h };
}

function overlap(a: PinBox, b: PinBox, gap: number) {
  const x = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + gap;
  const y = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + gap;
  return x > 0 && y > 0 ? { x, y } : null;
}

/** Push overlapping pin boxes apart. Offsets are pixels from each pin's map position. */
export function pinOffsets(boxes: PinBox[], gap = 18): PinOffset[] {
  const offsets = boxes.map(() => ({ x: 0, y: 0 }));
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = shifted(boxes[i], offsets[i]);
        const b = shifted(boxes[j], offsets[j]);
        const hit = overlap(a, b, gap);
        if (!hit) continue;
        moved = true;
        if (hit.y <= hit.x) {
          const dir = a.y + a.h / 2 <= b.y + b.h / 2 ? -1 : 1;
          offsets[i].y += (dir * hit.y) / 2;
          offsets[j].y -= (dir * hit.y) / 2;
        } else {
          const dir = a.x + a.w / 2 <= b.x + b.w / 2 ? -1 : 1;
          offsets[i].x += (dir * hit.x) / 2;
          offsets[j].x -= (dir * hit.x) / 2;
        }
      }
    }
    if (!moved) break;
  }
  return offsets;
}

export function pinsOverlap(boxes: PinBox[], gap = 0) {
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (overlap(boxes[i], boxes[j], gap)) return true;
    }
  }
  return false;
}
