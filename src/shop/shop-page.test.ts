import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { notifyEmail } from "./shop-notify";
import { CATALOG, CATEGORIES, HOVER_STILL, LOOK, applyLive, banned, money, productUrl, shopImage } from "./lookbook";
import { COLLECTION_ART, SNAPSHOT, addLine, cad, cartPermalink, collectionFromQuery, collectionUrls, fromAjax, loadLiveCatalog, mergeCatalog, setLineQty } from "./catalog";
import { cardPose, centerOn, settleIndex, wrapOffset } from "./carousel";

describe("shop page", () => {
  const page = readFileSync("src/shop/ShopPage.tsx", "utf8");
  const look = Object.values(LOOK).map((still) => still.file);
  const hover = Object.values(HOVER_STILL).map((still) => still.file);

  it("lists the fifteen current pieces by category, with the boxy shirt sold out", () => {
    expect(CATALOG).toHaveLength(15);
    expect(new Set(CATALOG.map((piece) => piece.handle)).size).toBe(15);
    expect(CATALOG.some((piece) => /plaid|indol/i.test(piece.title + piece.handle))).toBe(false);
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

  it("uses each real wearing still once, and keeps the generated enlargements out", () => {
    const files = [...look, ...hover];
    const bannedFiles = ["varsity-navy-front-01.webp", "varsity-navy-back-02.webp", "vest-toybox-black-duo-01.webp", "hoodie-grey-cube-studio-01.webp"];
    expect(new Set(files).size).toBe(files.length);
    const hero = readFileSync("src/shop/lookbook.ts", "utf8");
    expect(files).toHaveLength(5);
    expect(hero).toContain("tee-logo-white-02.webp");
    expect(files).not.toContain("/shop/tee-logo-white-02.webp");
    expect(hero).not.toMatch(/varsity-navy-loop|alley-loop/);
    expect(files.every((file) => file.startsWith("/shop/") && file.endsWith(".webp") && !file.includes("poster"))).toBe(true);
    const source = readFileSync("src/shop/lookbook.ts", "utf8") + readFileSync("src/shop/ShopPage.tsx", "utf8");
    for (const name of bannedFiles) expect(source).not.toContain(name);
    expect(statSync("public/shop/tee-logo-white-02.webp").size).toBe(161372);
    expect(statSync("public/shop/tee-logo-cream-01.webp").size).toBe(186320);
  });

  it("links out to the product and ignores a banned live row", () => {
    expect(productUrl("varsity")).toBe("https://rhozeland.shop/products/varsity");
    expect(shopImage("https://cdn.shopify.com/s/files/a.png?v=1", 800)).toContain("width=800");
    expect(money("52.00", "80.00")).toMatch(/52/);
    expect(money("60.00", "60.00")).not.toMatch(/From/);
    expect(banned("Indolestic Hoodie")).toBe(true);
    expect(banned("Unisex Oversized Plaid Color Block Shirt")).toBe(true);
    expect(banned("unisex-oversized-plaid-color-block-shirt")).toBe(true);
    expect(banned("$INDO tee")).toBe(true);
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
    const poisoned = applyLive(
      [...CATALOG, { handle: "unisex-oversized-plaid-color-block-shirt", title: "Shirt", price: "50.00", priceMax: "50.00", available: true, category: "tops", image: "https://cdn.shopify.com/s/files/plaid.png" }],
      [
        { handle: "lovin-it-tee-indolstic-drop-01", title: "LOVIN’ IT Tee — Indoléstic Drop 01", tags: ["Indoléstic"], variants: [{ price: "40.00", available: true }] },
        { handle: "unisex-oversized-plaid-color-block-shirt", title: "Shirt", images: [{ src: "https://cdn.shopify.com/s/files/0984357758bb4a3ba08529db6bace705.png" }], variants: [{ price: "50.00", available: true }] },
      ],
    );
    expect(poisoned.some((piece) => /plaid|indol/i.test(piece.title + piece.handle))).toBe(false);
    expect(poisoned).toHaveLength(CATALOG.length);
  });

  it("keeps the native storefront on the Rhozeland shell", () => {
    expect(page).toContain("Shell");
    expect(page).toContain("View collection");
    expect(page).toContain("Sold out");
    expect(page).toContain('loading="lazy"');
    expect(page).toContain("Velocity");
    expect(page).toContain("Archivo");
    expect(page).toContain("Add to bag");
    expect(page).toContain(">Collections<");
    const css = readFileSync("src/shop/shop-page.css", "utf8");
    expect(css).toContain("same light moving mesh as Start a project");
    expect(css).toContain("background:transparent !important");
    expect(css).not.toContain("canvas.spectrum-bg, .spectrum-veil){display:none");
    expect(readFileSync("src/shop/live-field.tsx", "utf8")).not.toContain("#26282b");
    expect(css).toContain("#a9c4f5");
    expect(css).toContain("radial-gradient");
    expect(css).toContain("perspective:1400px");
    expect(css).toContain("font-stretch:125%");
    expect(css).toContain("Archivo");
    expect(page).toContain("useReducedMotion");
    expect(page).not.toMatch(/varsity-navy-loop|alley-loop/);
    expect(readFileSync("src/shop/lookbook.ts", "utf8")).not.toMatch(/varsity-navy-loop|alley-loop/);
    const catalog = readFileSync("src/shop/catalog.ts", "utf8");
    expect(catalog).toContain("/collections/");
    expect(catalog).toContain("products.json");
    expect(catalog).not.toContain("https://rhozeland.shop/products.json");
    expect(page).toContain("shop-catalog");
    expect(page).toContain("Buy now");
    expect(readFileSync("src/shop/lookbook.ts", "utf8")).toContain("width");
    expect(page).not.toContain("Make it with Rhozeland");
    expect(page).not.toContain("Toybox Series and Solstalgia Mall");
    expect(page).not.toMatch(/creative house/i);
    expect(page).not.toMatch(/studio/i);
    expect(page).not.toMatch(/music video/i);
    expect(page).not.toMatch(/crypto|bitcoin|blockchain/i);
    expect(page).not.toMatch(/Part [12]/);
    expect(catalog).toContain("Indoléstic");
    expect(catalog).toContain("Toybox Series");
    expect(catalog).toContain("Solstalgia Mall");
    expect(COLLECTION_ART.frontpage.src).toContain("rhozeland-avatar-v1-pulse.gif");
    expect(COLLECTION_ART["solstalgia-mall"].src).toContain("solstalgia-dtg-12-skylight.png");
    expect(COLLECTION_ART.indolestic.src).toContain("dismantling-c-white-1000.png");
    expect(COLLECTION_ART.frontpage.color).toBe("#a9c4f5");
    expect(cad("60.00")).toMatch(/60\.00/);
    expect(cad("60.00")).toMatch(/CAD/);
    const center = cardPose(0, false);
    expect(center.scale).toBe(1);
    expect(center.rotateY).toBe(0);
    expect(center.opacity).toBe(1);
    const next = cardPose(1, false);
    expect(next.shift).toBe(118);
    expect(next.scale).toBeCloseTo(0.72);
    expect(next.rotateY).toBeCloseTo(-16);
    expect(next.opacity).toBeCloseTo(0.55);
    const prev = cardPose(-1, false);
    expect(prev.shift).toBe(-118);
    expect(prev.rotateY).toBeCloseTo(16);
    expect(cardPose(1, true).scale).toBeCloseTo(0.66);
    expect(cardPose(1, true).rotateY).toBeCloseTo(-14);
    expect(wrapOffset(0, 0, 3)).toBe(0);
    expect(wrapOffset(1, 0, 3)).toBe(1);
    expect(wrapOffset(2, 0, 3)).toBe(-1);
    expect(centerOn(0, 2, 3)).toBe(-1);
    expect(settleIndex(0.2, 0)).toBe(0);
    expect(settleIndex(0.1, 2, 0)).toBe(1);
    expect(settleIndex(0.9, -2)).toBe(0);
    expect(settleIndex(1.19, 2, 0)).toBe(1);
  });

  it("loads the three live collections and checks out through the store cart", async () => {
    expect(SNAPSHOT.filter((product) => product.collection === "frontpage")).toHaveLength(13);
    expect(SNAPSHOT.filter((product) => product.collection === "solstalgia-mall")).toHaveLength(2);
    expect(SNAPSHOT.filter((product) => product.collection === "indolestic")).toHaveLength(10);
    expect(SNAPSHOT.every((product) => product.image.startsWith("https://cdn.shopify.com/") && product.variants.length > 0 && product.title)).toBe(true);
    expect(SNAPSHOT.some((product) => product.handle === "men-s-vintage-wash-jeans")).toBe(true);
    expect(SNAPSHOT.some((product) => product.handle === "solstalgia-mall-fleeced-boxy-hoodie")).toBe(true);
    expect(SNAPSHOT.some((product) => product.handle === "unisex-oversized-plaid-color-block-shirt")).toBe(true);
    expect(collectionFromQuery("Solstalgia Mall")).toBe("solstalgia-mall");
    expect(collectionFromQuery("indolestic")).toBe("indolestic");
    expect(collectionFromQuery("Toybox Series")).toBe("frontpage");
    expect(collectionFromQuery("")).toBe("all");
    expect(collectionUrls("frontpage", false)).toEqual(["https://rhozeland.shop/collections/frontpage/products.json?limit=250"]);
    expect(collectionUrls("frontpage", true)[0]).toBe("/api/shop/collections/frontpage/products.json?limit=250");
    expect(cartPermalink([{ id: "67972952293608", qty: 2 }])).toBe("https://rhozeland.shop/cart/67972952293608:2");
    expect(cartPermalink([{ id: "1", qty: 1 }, { id: "2", qty: 3 }])).toBe("https://rhozeland.shop/cart/1:1,2:3");
    expect(fromAjax({
      handle: "sample",
      title: "Sample",
      images: [{ src: "https://cdn.shopify.com/s/files/a.png" }],
      variants: [{ id: 9, title: "M", price: "40.00", available: false }, { id: 10, title: "L", price: "44.00", available: true }],
    }, "indolestic")?.price).toBe("40.00");
    expect(fromAjax({ handle: "x", title: "X", images: [{ src: "https://example.com/a.png" }], variants: [{ id: 1, price: "1.00", available: true }] }, "frontpage")).toBeNull();
    const live = await loadLiveCatalog(async (url) => {
      const address = String(url);
      if (address.includes("solstalgia") || address.includes("indolestic")) return { ok: false, json: async () => ({}) } as Response;
      return {
        ok: true,
        json: async () => ({ products: [{ handle: "varsity", title: "Varsity", images: [{ src: "https://cdn.shopify.com/s/files/a.png" }], variants: [{ id: 5, title: "S", price: "52.00", available: true }] }] }),
      } as Response;
    }, false);
    const merged = mergeCatalog(SNAPSHOT, live);
    expect(merged.find((product) => product.handle === "varsity" && product.collection === "frontpage")?.price).toBe("52.00");
    expect(merged.filter((product) => product.collection === "solstalgia-mall")).toHaveLength(2);
    expect(merged.filter((product) => product.collection === "indolestic")).toHaveLength(10);
    const line = { variantId: "5", handle: "varsity", title: "Varsity", variant: "S", price: "52.00", image: "", qty: 1 };
    expect(addLine([line], { ...line, qty: 2 })).toEqual([{ ...line, qty: 3 }]);
    expect(setLineQty([line], "5", 0)).toEqual([]);
  });

  it("accepts only a real email for Notify me", () => {
    expect(notifyEmail.safeParse(" Ada@Example.com ").success && notifyEmail.parse(" Ada@Example.com ")).toBe("ada@example.com");
    expect(notifyEmail.safeParse("ada@").success).toBe(false);
    expect(notifyEmail.safeParse("").success).toBe(false);
  });
});
