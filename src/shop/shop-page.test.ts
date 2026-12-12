import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { notifyEmail } from "./shop-notify";

describe("shop page", () => {
  const source = readFileSync("src/shop/ShopPage.tsx", "utf8");
  it("lists exactly the six Essentials pieces, with no Solstalgia products and no prices", () => {
    const names = [...source.matchAll(/\{ name: "([^"]+)"/g)].map((m) => m[1]);
    expect(names).toEqual(["Rhozeland Base Logo tee", "Gradient Hoodie", "Toybox Vest", "Heavyweight (Toybox)", "Varsity jacket", "Contrast Side Stripe Track Jacket"]);
    expect(source).not.toMatch(/solstalgia/i);
    expect(source).not.toMatch(/\$\d|price:/i);
    expect(source).toContain('STORE_URL = "https://rhozeland.shop"');
  });
  it("accepts only a real email for Notify me", () => {
    expect(notifyEmail.safeParse(" Ada@Example.com ").success && notifyEmail.parse(" Ada@Example.com ")).toBe("ada@example.com");
    expect(notifyEmail.safeParse("ada@").success).toBe(false);
    expect(notifyEmail.safeParse("").success).toBe(false);
  });
});
