import { describe, expect, it } from "vitest";
import { liftSpring, pillSpring, pressSpring } from "./springs";

describe("flux springs", () => {
  it("moves with spring physics, not a timed ease", () => {
    for (const spring of [pillSpring, liftSpring, pressSpring]) {
      expect(spring.type).toBe("spring");
      expect(spring.stiffness).toBeGreaterThan(0);
      expect(spring.damping).toBeGreaterThan(0);
      expect(spring).not.toHaveProperty("ease");
      expect(spring).not.toHaveProperty("duration");
    }
  });
});
