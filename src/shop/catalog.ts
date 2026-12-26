// The Online Store catalog behind /shop.
// Storefront API 2025-07 does not publish Solstalgia Mall or part of Toybox,
// so this rack reads rhozeland.shop collection JSON. The browser is allowed
// to read it today. Dev also tries a same-origin proxy. A committed snapshot
// paints first and fills any collection the network cannot reach.

import snapshotFile from "./store-snapshot.json";
import { shopImage, STORE_URL } from "./lookbook";

export type CollectionId = "frontpage" | "solstalgia-mall";

export const COLLECTIONS: { id: CollectionId; title: string }[] = [
  { id: "frontpage", title: "Toybox Series" },
  { id: "solstalgia-mall", title: "Solstalgia Mall" },
];

/** Official homepage artwork from rhozeland.shop, in the live slider order. Toybox is first so it opens centered. */
export const COLLECTION_ART: Record<CollectionId, { src: string; color: string; width: number; height: number }> = {
  frontpage: {
    src: "https://rhozeland.shop/cdn/shop/collections/rhozeland-avatar-v1-pulse.gif?v=1792761751&width=900",
    color: "#a9c4f5",
    width: 900,
    height: 900,
  },
  "solstalgia-mall": {
    src: "https://rhozeland.shop/cdn/shop/collections/solstalgia-dtg-12-skylight.png?v=1792761823&width=900",
    color: "#a9c4f5",
    width: 900,
    height: 900,
  },
};

/** Storefront prices, matching rhozeland.shop (`$60.00 CAD`). */
export function cad(amount: string) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "";
  const formatted = new Intl.NumberFormat("en-CA", {
    style: "currency",
    currency: "CAD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
  return /CAD/i.test(formatted) ? formatted : `${formatted} CAD`;
}

export type ShopVariant = { id: string; title: string; price: string; available: boolean };

export type ShopProduct = {
  handle: string;
  title: string;
  collection: CollectionId;
  image: string;
  images: string[];
  price: string;
  priceMax: string;
  available: boolean;
  variants: ShopVariant[];
};

export type BagLine = {
  variantId: string;
  handle: string;
  title: string;
  variant: string;
  price: string;
  image: string;
  qty: number;
};

type AjaxVariant = { id?: number | string; title?: string; price?: string; available?: boolean };
type AjaxProduct = { handle?: string; title?: string; images?: { src?: string }[]; variants?: AjaxVariant[] };

function sized(src: string, width: number) {
  return src ? shopImage(src, width) : "";
}

function present(product: ShopProduct): ShopProduct {
  const images = (product.images || []).map((src) => sized(src, 1200)).filter(Boolean);
  const image = sized(product.image, 900) || images[0] || "";
  return { ...product, image, images: images.length ? images : image ? [image] : [] };
}

// Indoléstic clothing stays off rhozeland.com, including the plaid color-block shirt.
const PUBLIC_COLLECTIONS = new Set<string>(COLLECTIONS.map((collection) => collection.id));
export const SNAPSHOT: ShopProduct[] = (snapshotFile.products as ShopProduct[])
  .filter((product) => PUBLIC_COLLECTIONS.has(product.collection) && !/indol|plaid color block|oversized-plaid/i.test(`${product.title} ${product.handle}`))
  .map(present);

export function collectionTitle(id: CollectionId) {
  return COLLECTIONS.find((collection) => collection.id === id)?.title || "";
}

export function collectionFromQuery(value: string): CollectionId | "all" {
  const text = value.trim().toLowerCase();
  if (!text || text === "all") return "all";
  if (text.includes("solstalgia")) return "solstalgia-mall";
  // Old Indoléstic collection links land on the full rack, not a hidden line.
  if (text.includes("indol")) return "all";
  if (text.includes("toybox") || text === "frontpage") return "frontpage";
  return "all";
}

/** Collection JSON, not the unscoped /products.json list. Dev tries the Vite proxy first. */
export function collectionUrls(handle: string, dev = false) {
  const path = `/collections/${handle}/products.json?limit=250`;
  const live = `${STORE_URL}${path}`;
  return dev ? [`/api/shop${path}`, live] : [live];
}

export function variantLabel(title: string) {
  return /^default title$/i.test(title) ? "" : title;
}

export function cartPermalink(lines: { id: string; qty: number }[]) {
  const parts = lines.filter((line) => line.id && line.qty > 0).map((line) => `${line.id}:${line.qty}`);
  if (!parts.length) return "";
  return `${STORE_URL}/cart/${parts.join(",")}`;
}

export function fromAjax(product: AjaxProduct, collection: CollectionId): ShopProduct | null {
  const handle = product.handle || "";
  const variants = (product.variants || [])
    .map((variant) => ({
      id: variant.id == null ? "" : String(variant.id),
      title: variant.title || "Default Title",
      price: variant.price || "0.00",
      available: variant.available === true,
    }))
    .filter((variant) => variant.id);
  const prices = variants.map((variant) => Number(variant.price)).filter((price) => Number.isFinite(price));
  const images = (product.images || [])
    .map((image) => image.src || "")
    .filter((src) => src.startsWith("https://cdn.shopify.com/"));
  if (!handle || !images.length) return null;
  return present({
    handle,
    title: product.title || handle,
    collection,
    image: images[0],
    images: images.slice(0, 4),
    price: (prices.length ? Math.min(...prices) : 0).toFixed(2),
    priceMax: (prices.length ? Math.max(...prices) : 0).toFixed(2),
    available: variants.some((variant) => variant.available),
    variants,
  });
}

export function productsIn(products: ShopProduct[], id: CollectionId | "all") {
  if (id === "all") return products;
  return products.filter((product) => product.collection === id);
}

/** A null live list keeps that collection's snapshot. An array, even empty, replaces it. */
export function mergeCatalog(base: ShopProduct[], live: (ShopProduct[] | null)[]) {
  return COLLECTIONS.flatMap((collection, index) => {
    const rows = live[index];
    if (!rows) return base.filter((product) => product.collection === collection.id);
    return rows;
  });
}

export async function loadLiveCatalog(fetchImpl: typeof fetch = fetch, dev = false): Promise<(ShopProduct[] | null)[]> {
  return Promise.all(COLLECTIONS.map(async (collection) => {
    for (const url of collectionUrls(collection.id, dev)) {
      try {
        const res = await fetchImpl(url);
        if (!res.ok) continue;
        const data = await res.json();
        if (!Array.isArray(data?.products)) continue;
        return (data.products as AjaxProduct[])
          .map((product) => fromAjax(product, collection.id))
          .filter((product): product is ShopProduct => Boolean(product));
      } catch {
        // The next address, then the snapshot, covers a blocked read.
      }
    }
    return null;
  }));
}

export function fromEdge(payload: { collections?: { handle?: string; products?: AjaxProduct[] }[] } | null): (ShopProduct[] | null)[] | null {
  const rows = payload?.collections;
  if (!Array.isArray(rows) || !rows.length) return null;
  return COLLECTIONS.map((collection) => {
    const found = rows.find((row) => row?.handle === collection.id);
    if (!found || !Array.isArray(found.products)) return null;
    return found.products
      .map((product) => fromAjax(product, collection.id))
      .filter((product): product is ShopProduct => Boolean(product));
  });
}

export function firstAvailable(product: ShopProduct) {
  return product.variants.find((variant) => variant.available) || product.variants[0] || null;
}

export function addLine(lines: BagLine[], line: BagLine): BagLine[] {
  const qty = Math.min(9, Math.max(1, line.qty));
  const existing = lines.find((row) => row.variantId === line.variantId);
  if (!existing) return [...lines, { ...line, qty }];
  return lines.map((row) => (row.variantId === line.variantId ? { ...row, qty: Math.min(9, row.qty + qty) } : row));
}

export function setLineQty(lines: BagLine[], variantId: string, qty: number) {
  if (qty <= 0) return lines.filter((row) => row.variantId !== variantId);
  return lines.map((row) => (row.variantId === variantId ? { ...row, qty: Math.min(9, qty) } : row));
}
