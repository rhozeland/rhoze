// /shop lists the current rhozeland.shop collections. Indoléstic never appears.
// Live Shopify JSON is tried first. The committed catalog is the fallback.
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Shell } from "@/create/shared";
import "./shop-page.css";

export const STORE_URL = "https://rhozeland.shop";
type Shot = { src: string; w: number; h: number };
type Piece = { title: string; handle: string; collection: string; price: string; images: Shot[] };
const FILTERS = ["All", "Toybox Series", "Solstalgia Mall"] as const;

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
  useEffect(() => { document.title = "Shop | Rhozeland"; }, []);
  useEffect(() => {
    let on = true;
    const clean = (rows: Piece[]) => rows.filter((p) => p && p.handle && p.title && p.images?.[0]?.src && !/indol/i.test(`${p.title} ${p.handle} ${p.collection}`));
    const fromShopify = async (): Promise<Piece[]> => {
      const pull = async (handle: string, collection: string) => {
        const res = await fetch(`${STORE_URL}/collections/${handle}/products.json?limit=250`);
        if (!res.ok) throw Error();
        const data = await res.json();
        return ((data.products || []) as { title: string; handle: string; images?: { src: string; width?: number; height?: number }[]; variants?: { price: string }[] }[]).map((p) => ({
          title: p.title, handle: p.handle, collection, price: p.variants?.[0]?.price || "",
          images: (p.images || []).slice(0, 4).map((img) => ({ src: img.src, w: img.width || 0, h: img.height || 0 })),
        }));
      };
      const [toy, sol] = await Promise.all([pull("frontpage", "Toybox Series"), pull("solstalgia-mall", "Solstalgia Mall")]);
      return clean([...toy, ...sol]);
    };
    const fromFile = () => fetch("/shop-catalog.json").then((r) => { if (!r.ok) throw Error(); return r.json(); }).then((data: { products?: Piece[] }) => clean(data.products || []));
    fromShopify().then((rows) => { if (on && rows.length) setPieces(rows); else return fromFile().then((rows) => { if (on) setPieces(rows); }); })
      .catch(() => fromFile().then((rows) => { if (on) setPieces(rows); }).catch(() => { if (on) setFailed(true); }));
    return () => { on = false; };
  }, []);
  const shown = pieces.filter((p) => filter === "All" || p.collection === filter);
  return <Shell className="rz-shop2-shell"><div className="rz-shop2">
    <section className="rz-shop2-drop" aria-labelledby="shop-drop" style={pieces[0]?.images[0] ? { backgroundImage: `url(${pieces[0].images[0].src})` } : undefined}>
      <p className="rz-mono">rhozeland.shop</p>
      <h1 id="shop-drop">The shop.</h1>
      <p className="rz-shop2-lead">New pieces from the house, ready to wear.</p>
      <a className="rz-pill" href={STORE_URL} target="_blank" rel="noopener noreferrer">Shop rhozeland.shop <ArrowUpRight aria-hidden /></a>
    </section>
    <section aria-labelledby="shop-grid" className="rz-shop2-sec">
      <header>
        <div><p className="rz-mono">{shown.length} pieces</p><h2 id="shop-grid">The collection</h2></div>
      </header>
      <div className="rz-shop2-filters" role="group" aria-label="Collections">
        {FILTERS.map((name) => <button key={name} type="button" aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}
      </div>
      {failed && <p role="alert">The shop list didn't load. You can still browse rhozeland.shop.</p>}
      <ul className="rz-shop2-grid">{shown.map((p, i) => {
        const main = p.images[0];
        const alt = p.images[1];
        return <li key={p.handle}><a href={`${STORE_URL}/products/${p.handle}`} target="_blank" rel="noopener noreferrer">
          <span className="rz-shop2-img">
            {main && <img src={main.src} alt={p.title} width={main.w || undefined} height={main.h || undefined} loading={i < 3 ? "eager" : "lazy"} decoding="async" />}
            {alt && <img className="rz-shop2-alt" src={alt.src} alt="" width={alt.w || undefined} height={alt.h || undefined} loading="lazy" decoding="async" />}
          </span>
          <span className="rz-mono">{p.collection}</span>
          <b>{p.title}</b>
          <span className="rz-shop2-price">{money(p.price)}</span>
          <span className="rz-pill rz-pill--glass">View on rhozeland.shop <ArrowUpRight aria-hidden /></span>
        </a></li>;
      })}</ul>
    </section>
  </div></Shell>;
}
