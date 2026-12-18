// Geometry of the rhozeland.shop homepage slider.
// At rest, the center card is flat and full size. The previous card sits at
// translateX(-118%) scale(.72) rotateY(16deg); the next card mirrors it.
// Phone widths use the theme's 820px overrides (98% / .66 / 14deg).

export function wrapOffset(index: number, position: number, count: number) {
  let x = index - position;
  x %= count;
  if (x > count / 2) x -= count;
  if (x < -count / 2) x += count;
  return x;
}

export function centerOn(position: number, index: number, count: number) {
  return position + wrapOffset(index, position, count);
}

export function mod(n: number, count: number) {
  return ((n % count) + count) % count;
}

export type CardPose = {
  shift: number;
  scale: number;
  rotateY: number;
  opacity: number;
  z: number;
  active: boolean;
};

export function cardPose(offset: number, narrow = false): CardPose {
  const shiftUnit = narrow ? 98 : 118;
  const farScale = narrow ? 0.66 : 0.72;
  const rot = narrow ? 14 : 16;
  const t = Math.max(-1.5, Math.min(1.5, offset));
  const abs = Math.abs(t);
  const scale = 1 - Math.min(abs, 1) * (1 - farScale) - Math.max(0, abs - 1) * 0.22;
  const rotateY = (t < 0 ? 1 : t > 0 ? -1 : 0) * rot * Math.min(abs, 1);
  const opacity = abs <= 1 ? 1 - abs * 0.45 : Math.max(0.08, 0.55 - (abs - 1) * 0.9);
  return {
    shift: t * shiftUnit,
    scale,
    rotateY,
    opacity,
    z: 10 - Math.round(abs * 4),
    active: abs < 0.42,
  };
}

/** Snap after a drag. A short flick advances one card. A longer drag lands on the nearest card and does not add a second step. */
export function settleIndex(position: number, velocity: number, origin = Math.round(position)) {
  const travel = position - origin;
  if (Math.abs(velocity) > 0.85 && Math.abs(travel) < 0.55) {
    const dir = Math.sign(velocity) || Math.sign(travel) || 1;
    return origin + dir;
  }
  return Math.round(position);
}
