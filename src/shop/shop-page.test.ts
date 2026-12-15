import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { notifyEmail } from "./shop-notify";

describe("shop page", () => {
  const source = readFileSync("src/shop/ShopPage.tsx", "utf8");
  const catalog = JSON.parse(readFileSync("public/shop-catalog.json", "utf8"));
  it("lists the live Toybox and Solstalgia pieces and no Indoléstic", () => {
    expect(catalog.collections).toEqual(["Toybox Series", "Solstalgia Mall"]);
    expect(catalog.products).toHaveLength(15);
    expect(catalog.products.filter((p: { collection: string }) => p.collection === "Toybox Series")).toHaveLength(13);
    expect(catalog.products.filter((p: { collection: string }) => p.collection === "Solstalgia Mall")).toHaveLength(2);
    expect(JSON.stringify(catalog)).not.toMatch(/indol/i);
    expect(catalog.products.every((p: { images: { src: string }[]; price: string; handle: string }) => p.images[0].src.includes("cdn.shopify.com") && p.price && p.handle)).toBe(true);
    expect(source).toContain('STORE_URL = "https://rhozeland.shop"');
    expect(source).toContain("/products/");
    expect(source).toContain("Shell");
    expect(source).toContain("Shop rhozeland.shop");
    expect(source).not.toContain("Toybox Series and Solstalgia Mall");
    expect(source).toContain("!/indol/i.test");
    expect(source).toContain("/products.json");
    expect(source).toContain("width");
  });
  it("accepts only a real email for Notify me", () => {
    expect(notifyEmail.safeParse(" Ada@Example.com ").success && notifyEmail.parse(" Ada@Example.com ")).toBe("ada@example.com");
    expect(notifyEmail.safeParse("ada@").success).toBe(false);
    expect(notifyEmail.safeParse("").success).toBe(false);
  });
});
