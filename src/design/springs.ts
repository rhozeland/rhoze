// Shared springs for the liquid-glass layer. Stiffness and damping are the spring;
// nothing here uses a linear or cubic ease. Light motion, short travel.

export const pillSpring = { type: "spring" as const, stiffness: 420, damping: 34, mass: 0.72 };
export const liftSpring = { type: "spring" as const, stiffness: 320, damping: 26, mass: 0.7 };
export const pressSpring = { type: "spring" as const, stiffness: 620, damping: 28, mass: 0.45 };

export function prefersReducedMotion() {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}
