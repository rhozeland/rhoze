import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { notifyEmail } from "./shop-notify";
import { CATALOG, CATEGORIES, HERO_STILL, HOVER_STILL, LOOK, applyLive, banned, frameStyle, money, productUrl, shopImage } from "./lookbook";

describe("shop page", () => {
  const page = readFileSync("src/shop/ShopPage.tsx", "utf8");
  const look = Object.values(LOOK).map((still) => still.file);
  const hover = Object.values(HOVER_STILL).map((still) => still.file);

  it("lists the sixteen current pieces by category, with the boxy shirt sold out", () => {
    expect(CATALOG).toHaveLength(16);
    expect(new Set(CATALOG.map((piece) => piece.handle)).size).toBe(16);
    expect(CATEGORIES.map((category) => category.label)).toEqual(["Outerwear", "Hoodies & Sweats", "Tees & Tops", "Bottoms"]);
    expect(CATALOG.filter((piece) => piece.category === "outerwear").map((piece) => piece.title)).toEqual([
      "Varsity",
      "Toybox Vest",
      "Contrast Side Stripe Fleece Cropped Track Jacket",
    ]);
    expect(CATALOG.find((piece) => piece.title === "Unisex Boxy Long Sleeve Shirt")?.available).toBe(false);
    expect(JSON.stringify(CATALOG)).not.toMatch(/indol/i);
    expect(CATALOG.every((piece) => piece.image.includes("cdn.shopify.com") && piece.price && piece.handle)).toBe(true);
  });

  it("uses each wearing still once, and a hover photo is not also in the lookbook", () => {
    const files = [HERO_STILL.file, ...look, ...hover];
    expect(new Set(files).size).toBe(files.length);
    expect(files).toHaveLength(10);
    expect(look).not.toContain(HERO_STILL.file);
    expect(Number(frameStyle(HERO_STILL)["--crop-top"])).toBeGreaterThan(0);
    expect(files.every((file) => file.startsWith("/shop/") && file.endsWith(".webp") && !file.includes("poster"))).toBe(true);
    // Delivered bytes, so a recompress would fail this.
    expect(statSync("public/shop/varsity-navy-front-01.webp").size).toBe(130664);
    expect(statSync("public/shop/varsity-navy-loop-01.mp4").size).toBe(2191670);
    expect(statSync("public/shop/sweatshirt-navy-cube-alley-loop-01.mp4").size).toBe(2429847);
    expect(statSync("public/shop/varsity-navy-loop-01-poster.webp").size).toBeGreaterThan(1000);
  });

  it("links out to the product and ignores a banned live row", () => {
    expect(productUrl("varsity")).toBe("https://rhozeland.shop/products/varsity");
    expect(shopImage("https://cdn.shopify.com/s/files/a.png?v=1", 800)).toContain("width=800");
    expect(money("52.00", "80.00")).toMatch(/52/);
    expect(money("60.00", "60.00")).not.toMatch(/From/);
    expect(banned("Indolestic Hoodie")).toBe(true);
    const next = applyLive(CATALOG, [{ handle: "varsity", title: "Indolestic Varsity", variants: [{ price: "1.00", available: true }] }]);
    expect(next.find((piece) => piece.handle === "varsity")?.title).toBe("Varsity");
    expect(next.find((piece) => piece.handle === "varsity")?.price).toBe("52.00");
    expect(next.some((piece) => banned(piece.title))).toBe(false);
    const sold = applyLive(CATALOG, [{
      handle: "unisex-boxy-long-sleeve-shirt-1",
      title: "Unisex Boxy Long Sleeve Shirt",
      images: [{ src: "https://cdn.shopify.com/s/files/1/0815/3628/6952/files/example.png" }],
      variants: [{ price: "48.06", available: false }],
    }]);
    const shirt = sold.find((piece) => piece.handle === "unisex-boxy-long-sleeve-shirt-1");
    expect(shirt?.available).toBe(false);
    expect(shirt?.image).toContain("width=900");
  });

  it("keeps the page copy plain, lazy, and poster-first", () => {
    expect(page).toContain("Shell");
    expect(page).toContain("Shop the drop");
    expect(page).toContain("The current collection.");
    expect(page).toContain("Sold out");
    expect(page).toContain('loading="lazy"');
    expect(page).toContain("poster={poster}");
    expect(page).toContain('data-rz-loop="view"');
    expect(page).toContain("useReducedMotion");
    expect(readFileSync("src/shop/lookbook.ts", "utf8")).toContain("varsity-navy-front-01.webp");
    expect(page).not.toContain("varsity-navy-loop");
    expect(page).toContain("/products.json");
    expect(readFileSync("src/shop/lookbook.ts", "utf8")).toContain("width");
    expect(page).not.toContain("Make it with Rhozeland");
    expect(page).not.toContain("Toybox Series and Solstalgia Mall");
    expect(page).not.toMatch(/creative house/i);
    expect(page).not.toMatch(/crypto|bitcoin|blockchain/i);
    expect(page).not.toMatch(/indol/i);
  });

  it("accepts only a real email for Notify me", () => {
    expect(notifyEmail.safeParse(" Ada@Example.com ").success && notifyEmail.parse(" Ada@Example.com ")).toBe("ada@example.com");
    expect(notifyEmail.safeParse("ada@").success).toBe(false);
    expect(notifyEmail.safeParse("").success).toBe(false);
  });
});
