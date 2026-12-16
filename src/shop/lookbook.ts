// The shop's clothes list and the wearing photos.
// Prices start from the vetted store snapshot and can be refreshed from Shopify.
// Each still file is named once here, so the page can show it in only one place.

export const STORE_URL = "https://rhozeland.shop";

export type CategoryId = "outerwear" | "sweats" | "tops" | "bottoms";

export type Piece = {
  handle: string;
  title: string;
  price: string;
  priceMax: string;
  image: string;
  available: boolean;
  category: CategoryId;
};

export type LookStill = {
  file: string;
  alt: string;
  focal: string;
  /** Product handle when this photo is a piece we sell. Lifestyle photos have none. */
  handle: string | null;
  /** Share of the file that is a black bar, so the photo can scale past it. */
  cropTop?: number;
  cropBottom?: number;
};

type LiveProduct = {
  title?: string;
  handle?: string;
  images?: { src?: string }[];
  variants?: { price?: string; available?: boolean }[];
};

const img = (src: string) => src;

// Order inside each category is the order of the rack.
export const CATALOG: Piece[] = [
  { handle: "varsity", title: "Varsity", price: "52.00", priceMax: "80.00", available: true, category: "outerwear", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/8e471d10c6d84046b148d9bcd5f8a857.png?v=1797140047") },
  { handle: "toybox-vest", title: "Toybox Vest", price: "45.00", priceMax: "45.00", available: true, category: "outerwear", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/31db11eb4d334594a005a9c5d3830341.png?v=1797138945") },
  { handle: "contrast-side-stripe-fleece-cropped-track-jacket", title: "Contrast Side Stripe Fleece Cropped Track Jacket", price: "60.00", priceMax: "67.00", available: true, category: "outerwear", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/2dbde744f9334587aa7fa9cb8ab7fef4.png?v=1797139192") },
  { handle: "heavyweight-toybox", title: "Heavyweight (Toybox)", price: "60.00", priceMax: "60.00", available: true, category: "sweats", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/e2f01b9d9b0a45198493d4ad9a29a152.png?v=1797139834") },
  { handle: "gradient-hoodie", title: "Gradient Hoodie", price: "58.00", priceMax: "80.00", available: true, category: "sweats", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/473fc2690d094fbebed8538f46013f01.png?v=1797138948") },
  { handle: "heavyweight-white-toybox", title: "Heavyweight (White Toybox)", price: "60.00", priceMax: "60.00", available: true, category: "sweats", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/18b9291f0652428183843f1a497da215.png?v=1797179377") },
  { handle: "solstalgia-mall-fleeced-boxy-hoodie", title: "Solstalgia Mall Fleeced Boxy Hoodie", price: "65.00", priceMax: "65.00", available: true, category: "sweats", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/1222e71437b94c55b7f4a72bea3af565.png?v=1797179299") },
  { handle: "rhozeland-base-logo", title: "Rhozeland Base Logo", price: "25.00", priceMax: "27.55", available: true, category: "tops", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/3e8900b7de174f9fba9ab619d50849ff.png?v=1797134203") },
  { handle: "unisex-sunfade-boxy-long-sleeve-t-shirt", title: "Unisex Sunfade Boxy Long Sleeve T-Shirt", price: "40.00", priceMax: "54.54", available: true, category: "tops", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/3d02e47d1a3244788aef79f4f523597a.png?v=1797178273") },
  { handle: "unisex-boxy-long-sleeve-shirt-1", title: "Unisex Boxy Long Sleeve Shirt", price: "48.06", priceMax: "50.00", available: false, category: "tops", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/8ae3bf1bda4e4a70ae9385ca30ba7156_d08e2699-2389-4cd9-9b1b-ceded757b427.png?v=1797135828") },
  { handle: "unisex-oversized-plaid-color-block-shirt", title: "Unisex Oversized Plaid Color Block Shirt", price: "50.00", priceMax: "75.50", available: true, category: "tops", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/0984357758bb4a3ba08529db6bace705.png?v=1797138475") },
  { handle: "v-neck-lapel-crop-top", title: "V-Neck Lapel Crop Top", price: "25.00", priceMax: "34.00", available: true, category: "tops", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/661509235f3b47a29fff0390a2b79e84.png?v=1797134613") },
  { handle: "solstalgia-french-terry-boxy-tank-top", title: "Solstalgia French Terry Boxy Tank Top", price: "38.50", priceMax: "40.00", available: true, category: "tops", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/26952f901df341af9969ac7b56441c70.png?v=1797179232") },
  { handle: "womens-vintage-denim-jeans", title: "Women’s Vintage Denim Jeans", price: "60.00", priceMax: "60.00", available: true, category: "bottoms", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/c4d7e5c47b94480f9e2d7d264544a7fb.png?v=1797288008") },
  { handle: "men-s-vintage-wash-jeans", title: "Men's Vintage Wash Jeans", price: "60.00", priceMax: "60.00", available: true, category: "bottoms", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/a445e6055739483bacdb96e29e83bbbc.png?v=1797287952") },
  { handle: "mens-barrel-leg-pants", title: "Dress Pants", price: "60.00", priceMax: "60.00", available: true, category: "bottoms", image: img("https://cdn.shopify.com/s/files/1/0815/3628/6952/files/Black_Wide-Leg_Trousers_Back_View.png?v=1797180649") },
];

export const CATEGORIES: { id: CategoryId; label: string; kicker: string }[] = [
  { id: "outerwear", label: "Outerwear", kicker: "{ outerwear }" },
  { id: "sweats", label: "Hoodies & Sweats", kicker: "{ hoodies & sweats }" },
  { id: "tops", label: "Tees & Tops", kicker: "{ tees & tops }" },
  { id: "bottoms", label: "Bottoms", kicker: "{ bottoms }" },
];

// The front still opens the page. Its file has black bars, so the frame scales past them.
// The varsity loop is a yellow close-up when it fills a wide screen, so it is not the hero.
export const HERO_STILL: LookStill = {
  file: "/shop/varsity-navy-front-01.webp",
  alt: "Person wearing the navy varsity jacket",
  focal: "center center",
  handle: "varsity",
  cropTop: 118 / 2000,
  cropBottom: 100 / 2000,
};

// Photos that stay on the lookbook. The spare angles are reserved for the rack hover.
export const LOOK = {
  front: { file: "/shop/varsity-navy-back-02.webp", alt: "", focal: "50% 30%", handle: "varsity" },
  vest: { file: "/shop/vest-toybox-black-duo-01.webp", alt: "", focal: "50% 35%", handle: "toybox-vest" },
  tee: { file: "/shop/tee-logo-cream-01.webp", alt: "", focal: "50% 25%", handle: "rhozeland-base-logo" },
  grey: { file: "/shop/hoodie-grey-cube-studio-01.webp", alt: "Person in a grey hoodie with a white cube mark, seated at a desk.", focal: "50% 30%", handle: null },
  group: { file: "/shop/group-logo-tees-street-01.webp", alt: "", focal: "50% 45%", handle: "rhozeland-base-logo" },
  wide: { file: "/shop/quarterzip-dark-woman-01.webp", alt: "", focal: "30% 45%", handle: "heavyweight-toybox" },
  cream: { file: "/shop/hoodie-cream-woman-01.webp", alt: "Person in a cream zip hoodie with a small cube mark.", focal: "50% 28%", handle: null },
} satisfies Record<string, LookStill>;

// A second photo of the same piece, used only when the card is hovered, never also printed above.
export const HOVER_STILL: Record<string, { file: string; focal: string }> = {
  "rhozeland-base-logo": { file: "/shop/tee-logo-white-02.webp", focal: "55% 30%" },
  "heavyweight-toybox": { file: "/shop/knit-quarterzip-dark-01.webp", focal: "50% 25%" },
};

export const ALLEY_FILM = {
  src: "/shop/sweatshirt-navy-cube-alley-loop-01.mp4",
  poster: "/shop/sweatshirt-navy-cube-alley-loop-01-poster.webp",
  label: "Person in a navy hoodie reaching toward a rose in an alley",
};

/** Cover the frame, and shift past a baked-in black bar so the bar never shows. */
export function frameStyle(still: { focal: string; cropTop?: number; cropBottom?: number }) {
  return {
    objectPosition: still.focal,
    "--crop-top": String(still.cropTop ?? 0),
    "--crop-bottom": String(still.cropBottom ?? 0),
  } as { objectPosition: string; "--crop-top": string; "--crop-bottom": string };
}

export function productUrl(handle: string) {
  return `${STORE_URL}/products/${handle}`;
}

/** Shopify's image CDN. Asking for a width keeps the grid from pulling the full file. */
export function shopImage(src: string, width = 900) {
  const [path, query = ""] = src.split("#")[0].split("?");
  const params = new URLSearchParams(query);
  params.set("width", String(width));
  return `${path}?${params.toString()}`;
}

export function money(price: string, priceMax?: string) {
  const n = Number(price);
  const max = Number(priceMax);
  if (!Number.isFinite(n)) return "";
  const fmt = (v: number) => {
    const whole = Math.abs(v - Math.round(v)) < 0.001;
    return v.toLocaleString("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
  };
  if (Number.isFinite(max) && max - n > 0.009) return `From ${fmt(n)}`;
  return fmt(n);
}

export function banned(text: string) {
  return /indol/i.test(text);
}

/** Fold a live Shopify product list onto the rack. A banned name is ignored, and unknown products are not added. */
export function applyLive(base: Piece[], products: LiveProduct[]): Piece[] {
  const live = new Map<string, LiveProduct>();
  for (const product of products) {
    const handle = product.handle || "";
    if (!handle || banned(`${product.title || ""} ${handle}`)) continue;
    live.set(handle, product);
  }
  return base.filter((piece) => !banned(`${piece.title} ${piece.handle}`)).map((piece) => {
    const row = live.get(piece.handle);
    if (!row) return piece;
    const variants = row.variants || [];
    const prices = variants.map((v) => Number(v.price)).filter((n) => Number.isFinite(n));
    const min = prices.length ? Math.min(...prices) : Number(piece.price);
    const max = prices.length ? Math.max(...prices) : Number(piece.priceMax);
    const available = variants.length ? variants.some((v) => v.available) : piece.available;
    const image = row.images?.find((shot) => shot.src)?.src;
    const title = row.title && !banned(row.title) ? row.title : piece.title;
    return {
      ...piece,
      title,
      price: min.toFixed(2),
      priceMax: max.toFixed(2),
      available,
      image: image ? shopImage(image, 900) : shopImage(piece.image, 900),
    };
  });
}

export function piecesIn(pieces: Piece[], id: CategoryId) {
  return pieces.filter((piece) => piece.category === id);
}
