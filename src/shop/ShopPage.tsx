// /shop lists the current rhozeland.shop collections. A banned name never appears.
// Live Shopify JSON is tried first. The committed catalog is the fallback.
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Shell } from "@/create/shared";
import "./shop-page.css";

export const STORE_URL = "https://rhozeland.shop";
type Shot = { src: string; w: number; h: number };
type Piece = { title: string; handle: string; collection: string; price: string; images: Shot[] };
const FILTERS = ["All", "Toybox Series", "Solstalgia Mall"] as const;
// A sharp packshot. The night lifestyle photo was too grainy for the header.
const HERO_FALLBACK = "https://cdn.shopify.com/s/files/1/0815/3628/6952/files/473fc2690d094fbebed8538f46013f01.png?v=1797138948&width=1600";

/** Shopify's CDN. width=800 is the size that actually paints. The full file was leaving grey cards. */
export function shopImage(src: string, width: number) {
  const [path, query = ""] = src.split("#")[0].split("?");
  const params = new URLSearchParams(query);
  params.set("width", String(width));
  return `${path}?${params.toString()}`;
}

function money(price: string) {
  const n = Number(price);
  if (!Number.isFinite(n)) return "";
  return n.toLocaleString("en-CA", { style: "currency", currency: "CAD" });
}

export default function ShopPage() {
  const [pieces, setPieces] = useState<Piece[]>([]);
  // /shop?collection=Solstalgia%20Mall opens that collection. The case page uses this link.
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>(() => {
    const asked = new URLSearchParams(location.search).get("collection") || "";
    return (FILTERS as readonly string[]).includes(asked) ? (asked as (typeof FILTERS)[number]) : "All";
  });
  const [failed, setFailed] = useState(false);
  const [hero, setHero] = useState(HERO_FALLBACK);
  useEffect(() => { document.title = "Shop | Rhozeland"; }, []);
  useEffect(() => {
    let on = true;
    const clean = (rows: Piece[]) => rows.filter((p) => p && p.handle && p.title && p.images?.[0]?.src && !/indol/i.test(`${p.title} ${p.handle} ${p.collection}`));
    const shape = (p: { title: string; handle: string; images?: { src: string; width?: number; height?: number }[]; variants?: { price: string }[] }, collection?: string): Piece => ({
      title: p.title,
      handle: p.handle,
      collection: collection || (/solstalgia/i.test(`${p.title} ${p.handle}`) ? "Solstalgia Mall" : "Toybox Series"),
      price: p.variants?.[0]?.price || "",
      // First photo only. A product with no file is left out of the grid.
      images: (p.images || []).slice(0, 1).filter((img) => img.src).map((img) => ({ src: shopImage(img.src, 800), w: img.width || 0, h: img.height || 0 })),
    });
    const fromShopify = async (): Promise<{ rows: Piece[]; hero: string }> => {
      // Collections come from the live shop. The banned collection is skipped before any product is read.
      const colRes = await fetch(`${STORE_URL}/collections.json?limit=50`);
      if (!colRes.ok) throw Error();
      const colData = await colRes.json();
      const cols = ((colData.collections || []) as { handle: string; title: string; products_count?: number }[])
        .filter((c) => c.handle && (c.products_count || 0) > 0 && !/indol/i.test(`${c.handle} ${c.title}`));
      const seen = new Set<string>();
      const rows: Piece[] = [];
      let life = "";
      for (const col of cols) {
        const res = await fetch(`${STORE_URL}/collections/${col.handle}/products.json?limit=250`);
        if (!res.ok) continue;
        const data = await res.json();
        const products = (data.products || []) as { title: string; handle: string; images?: { src: string; width?: number; height?: number }[]; variants?: { price: string }[] }[];
        for (const product of products) {
          if (seen.has(product.handle)) continue;
          seen.add(product.handle);
          const piece = shape(product, col.title);
          if (piece.images[0]?.src) rows.push(piece);
          if (!life && /gradient hoodie/i.test(product.title)) {
            const shot = product.images?.find((img) => /\.png(\?|$)/i.test(img.src));
            if (shot?.src) life = shot.src;
          }
        }
      }
      return { rows: clean(rows), hero: life ? shopImage(life, 1600) : HERO_FALLBACK };
    };
    const fromFile = () => fetch("/shop-catalog.json").then((r) => { if (!r.ok) throw Error(); return r.json(); }).then((data: { products?: Piece[]; hero?: { src: string } }) => ({
      rows: clean((data.products || []).map((p) => ({ ...p, images: (p.images || []).slice(0, 1).map((img) => ({ ...img, src: shopImage(img.src, 800) })) }))),
      hero: data.hero?.src ? shopImage(data.hero.src, 1600) : HERO_FALLBACK,
    }));
    fromShopify().then((pack) => { if (!on) return; if (pack.rows.length) { setPieces(pack.rows); setHero(pack.hero); } else return fromFile().then((file) => { if (on) { setPieces(file.rows); setHero(file.hero); } }); })
      .catch(() => fromFile().then((file) => { if (on) { setPieces(file.rows); setHero(file.hero); } }).catch(() => { if (on) setFailed(true); }));
    return () => { on = false; };
  }, []);
  // All shows each collection on its own. A chosen chip shows just that collection.
  const groups = (filter === "All" ? ["Toybox Series", "Solstalgia Mall"] : [filter])
    .map((name) => ({ name, rows: pieces.filter((p) => p.collection === name) }))
    .filter((group) => group.rows.length);
  const shownCount = groups.reduce((n, group) => n + group.rows.length, 0);
  return <Shell className="rz-shop2-shell"><div className="rz-shop2">
    <section className="rz-shop2-drop" aria-labelledby="shop-drop">
      <div>
        <p className="rz-mono">rhozeland.shop</p>
        <h1 id="shop-drop">The shop.</h1>
        <p className="rz-shop2-lead">Apparel and objects by Rhozeland.</p>
        <a className="rz-pill" href={STORE_URL} target="_blank" rel="noopener noreferrer">Shop rhozeland.shop <ArrowUpRight aria-hidden /></a>
      </div>
      <img src={hero} alt="" />
    </section>
    <section aria-labelledby="shop-grid" className="rz-shop2-sec">
      <header>
        <div><p className="rz-mono">{shownCount} pieces</p><h2 id="shop-grid">The collection</h2></div>
      </header>
      <div className="rz-shop2-filters" role="group" aria-label="Collections">
        {FILTERS.map((name) => <button key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}
      </div>
      {failed && <p role="alert">The shop list didn't load. You can still browse rhozeland.shop.</p>}
      {groups.map((group) => <section key={group.name} className="rz-shop2-group" aria-label={group.name}>
        <h3>{group.name}</h3>
        <ul className="rz-shop2-grid">{group.rows.map((p, i) => {
          const main = p.images[0];
          return <li key={p.handle}><a href={`${STORE_URL}/products/${p.handle}`} target="_blank" rel="noopener noreferrer">
            <span className="rz-shop2-img">
              {main && <img src={main.src} alt={p.title} width={main.w || undefined} height={main.h || undefined} loading={i < 4 ? "eager" : "lazy"} decoding="async" />}
            </span>
            <span className="rz-mono">{p.collection}</span>
            <b>{p.title}</b>
            <span className="rz-shop2-price">{money(p.price)}</span>
            <span className="rz-pill rz-pill--glass">View on rhozeland.shop <ArrowUpRight aria-hidden /></span>
          </a></li>;
        })}</ul>
      </section>)}
    </section>
  </div></Shell>;
}
