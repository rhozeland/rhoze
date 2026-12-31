// /shop is the rhozeland.shop storefront, drawn natively on rhozeland.com.
// The homepage carousel, collection grid and bag stay on this origin.
// Checkout still leaves for https://rhozeland.shop/cart/<variant_id>:<qty>.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useReducedMotion } from "framer-motion";
import { Shell } from "@/create/shared";
import { supabase } from "@/integrations/supabase/client";
import { productUrl } from "./lookbook";
import {
  COLLECTION_ART,
  COLLECTIONS,
  SNAPSHOT,
  addLine,
  cad,
  cartPermalink,
  collectionFromQuery,
  collectionTitle,
  firstAvailable,
  fromEdge,
  loadLiveCatalog,
  mergeCatalog,
  productsIn,
  setLineQty,
  variantLabel,
  type BagLine,
  type CollectionId,
  type ShopProduct,
} from "./catalog";
import { cardPose, centerOn, mod, settleIndex, wrapOffset } from "./carousel";
import LiveField from "./live-field";
import "./shop-page.css";

const BAG_KEY = "rhozeland-shop-bag";
const FONT = "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,100..900&display=swap";

function useQuiet() {
  const reduced = useReducedMotion();
  if (reduced != null) return reduced;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function shopPortal() {
  return document.querySelector(".rz-shop2-shell") || document.getElementById("root") || document.getElementById("profile-root");
}

function readBag(): BagLine[] {
  try {
    const raw = JSON.parse(localStorage.getItem(BAG_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((line) => line && typeof line.variantId === "string" && Number(line.qty) > 0).map((line) => ({
      variantId: line.variantId,
      handle: String(line.handle || ""),
      title: String(line.title || "Piece"),
      variant: String(line.variant || ""),
      price: String(line.price || ""),
      image: String(line.image || ""),
      qty: Math.min(9, Number(line.qty) || 1),
    }));
  } catch {
    return [];
  }
}

function openStore(url: string) {
  if (!url) return;
  window.open(url, "_blank", "noopener,noreferrer");
}

function shopPath(collection: CollectionId | "all", product: string | null) {
  const url = new URL(location.href);
  if (collection === "all") url.searchParams.delete("collection");
  else url.searchParams.set("collection", collectionTitle(collection));
  if (product) url.searchParams.set("product", product);
  else url.searchParams.delete("product");
  return `${url.pathname}${url.search}${url.hash}`;
}

function useNarrow() {
  const [narrow, setNarrow] = useState(() => typeof matchMedia === "function" && matchMedia("(max-width: 820px)").matches);
  useEffect(() => {
    const media = matchMedia("(max-width: 820px)");
    const apply = () => setNarrow(media.matches);
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, []);
  return narrow;
}

function BagButton({ count, onClick }: { count: number; onClick: () => void }) {
  return (
    <button type="button" className="rz-store-bag" aria-label={count ? `Bag, ${count} items` : "Bag"} onClick={onClick}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 8h14l-1 12H6L5 8z" />
        <path d="M9 8a3 3 0 016 0" />
      </svg>
      <span className="rz-store-count" hidden={count <= 0} aria-live="polite">{count}</span>
    </button>
  );
}

function CollectionCarousel({
  counts,
  quiet,
  narrow,
  onOpen,
}: {
  counts: Record<CollectionId, number>;
  quiet: boolean;
  narrow: boolean;
  onOpen: (id: CollectionId) => void;
}) {
  const n = COLLECTIONS.length;
  const posRef = useRef(0);
  const targetRef = useRef(0);
  const dragging = useRef(false);
  const moved = useRef(0);
  const velRef = useRef(0);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const stageRef = useRef<HTMLDivElement>(null);
  const narrowRef = useRef(narrow);
  narrowRef.current = narrow;
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const suppress = useRef(false);
  pausedRef.current = paused;

  useLayoutEffect(() => {
    let frame = 0;
    let last = performance.now();
    let alive = true;
    const apply = () => {
      const phone = narrowRef.current;
      COLLECTIONS.forEach((_, i) => {
        const el = cards.current[i];
        if (!el) return;
        const off = wrapOffset(i, posRef.current, n);
        const pose = cardPose(off, phone);
        el.style.transform = `translate(-50%, -50%) translateX(${pose.shift}%) scale(${pose.scale}) rotateY(${pose.rotateY}deg)`;
        // Fade the picture, not the title. Side-card labels still have to clear contrast.
        el.style.opacity = "1";
        const art = el.querySelector<HTMLElement>(".rz-store-art");
        if (art) art.style.opacity = String(pose.opacity);
        el.style.zIndex = String(pose.z);
        el.style.pointerEvents = Math.abs(off) > 1.25 ? "none" : "auto";
      });
      const shown = mod(Math.round(targetRef.current), n);
      if (shown !== indexRef.current) {
        indexRef.current = shown;
        if (alive) setIndex(shown);
      }
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      const dt = Math.min(48, now - last);
      last = now;
      if (!dragging.current) {
        const dest = targetRef.current;
        const k = quiet ? 1 : 1 - Math.exp(-dt / 280);
        posRef.current += (dest - posRef.current) * k;
        if (Math.abs(dest - posRef.current) < 0.0015) posRef.current = dest;
      }
      apply();
    };
    apply();
    frame = requestAnimationFrame(loop);
    return () => { alive = false; cancelAnimationFrame(frame); };
  }, [n, quiet]);

  useEffect(() => {
    if (quiet || paused) return;
    const id = window.setTimeout(() => {
      if (pausedRef.current || dragging.current || document.hidden) return;
      targetRef.current += 1;
    }, 5000);
    return () => clearTimeout(id);
  }, [quiet, paused, index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (document.querySelector("[role=dialog]")) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      event.preventDefault();
      targetRef.current += event.key === "ArrowRight" ? 1 : -1;
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    let acc = 0;
    let locked = 0;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const now = performance.now();
      if (now < locked) return;
      acc += Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
      if (Math.abs(acc) < 48) return;
      targetRef.current += Math.sign(acc);
      acc = 0;
      locked = now + 280;
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, []);

  function go(i: number) {
    targetRef.current = centerOn(posRef.current, i, n);
  }

  return (
    <section className={`rz-store-stage${paused ? " is-paused" : ""}`} ref={stageRef} aria-roledescription="carousel" aria-label="Collections">
      <div
        className="rz-store-panels"
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setPaused(true); }}
        onPointerLeave={(event) => { if (event.pointerType === "mouse") setPaused(false); }}
        onPointerDown={(event) => {
          if (event.pointerType === "mouse" && event.button !== 0) return;
          dragging.current = true;
          moved.current = 0;
          velRef.current = 0;
          const startX = event.clientX;
          const startPos = posRef.current;
          const downCard = (event.target as HTMLElement | null)?.closest<HTMLElement>(".rz-store-card") || null;
          let lastX = event.clientX;
          let lastT = performance.now();
          const stage = stageRef.current;
          try { stage?.setPointerCapture(event.pointerId); } catch { /* The drag still follows window events. */ }
          const move = (e: PointerEvent) => {
            const step = Math.max(180, (stage?.clientWidth || 800) * (narrowRef.current ? 0.42 : 0.28));
            const dx = e.clientX - startX;
            moved.current = Math.max(moved.current, Math.abs(dx));
            posRef.current = startPos - dx / step;
            const now = performance.now();
            const dt = Math.max(8, now - lastT);
            velRef.current = ((lastX - e.clientX) / step) * (1000 / dt);
            lastX = e.clientX;
            lastT = now;
          };
          const up = (e: PointerEvent) => {
            dragging.current = false;
            try { stage?.releasePointerCapture(e.pointerId); } catch { /* Capture was already released. */ }
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            window.removeEventListener("pointercancel", up);
            if (moved.current > 8) targetRef.current = settleIndex(posRef.current, velRef.current, startPos);
            else {
              targetRef.current = Math.round(posRef.current);
              const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>(".rz-store-card") || downCard;
              const id = hit?.dataset.collection as CollectionId | undefined;
              const card = id ? COLLECTIONS.findIndex((collection) => collection.id === id) : -1;
              if (card >= 0 && id) {
                suppress.current = true;
                const off = wrapOffset(card, posRef.current, n);
                if (Math.abs(off) < 0.42) onOpen(id);
                else targetRef.current = centerOn(posRef.current, card, n);
              }
            }
            if (e.pointerType !== "mouse") {
              setPaused(true);
              window.setTimeout(() => setPaused(false), 1800);
            }
            window.setTimeout(() => { moved.current = 0; }, 80);
          };
          window.addEventListener("pointermove", move);
          window.addEventListener("pointerup", up);
          window.addEventListener("pointercancel", up);
        }}
      >
        {COLLECTIONS.map((collection, i) => {
          const art = COLLECTION_ART[collection.id];
          const count = counts[collection.id];
          return (
            <button
              key={collection.id}
              type="button"
              className="rz-store-card"
              data-collection={collection.id}
              ref={(node) => { cards.current[i] = node; }}
              aria-label={i === index ? `View collection ${collection.title}, ${count} products` : `Show ${collection.title}`}
              aria-current={i === index ? "true" : undefined}
              onClick={() => {
                if (suppress.current) { suppress.current = false; return; }
                if (moved.current > 8) return;
                const off = wrapOffset(i, posRef.current, n);
                if (Math.abs(off) < 0.42) onOpen(collection.id);
                else targetRef.current = centerOn(posRef.current, i, n);
              }}
            >
              <span className="rz-store-art">
                <img
                  src={art.src}
                  alt=""
                  width={art.width}
                  height={art.height}
                  draggable={false}
                  decoding="async"
                  loading={i === 0 ? "eager" : "lazy"}
                  {...{ fetchpriority: i === 0 ? "high" : "auto" }}
                />
              </span>
              <span className="rz-store-title">{collection.title}</span>
              <span className="rz-store-meta">{count} products</span>
            </button>
          );
        })}
      </div>
      <div className="rz-store-dots">
        {COLLECTIONS.map((collection, i) => (
          <button
            key={collection.id}
            type="button"
            className={`rz-store-dot${i === index ? " is-active" : ""}`}
            aria-label={`Show collection ${i + 1}`}
            aria-current={i === index ? "true" : undefined}
            onClick={() => go(i)}
          />
        ))}
      </div>
    </section>
  );
}

function ProductCard({ product, onOpen }: { product: ShopProduct; onOpen: (product: ShopProduct) => void }) {
  const quiet = useQuiet();
  return (
    <button
      type="button"
      className={`rz-store-piece${product.available ? "" : " is-sold"}`}
      data-handle={product.handle}
      data-collection={product.collection}
      onClick={() => onOpen(product)}
      onPointerMove={quiet ? undefined : (event) => {
        const r = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--rx", ((event.clientX - r.left) / r.width * 2 - 1).toFixed(2));
        event.currentTarget.style.setProperty("--ry", ((event.clientY - r.top) / r.height * 2 - 1).toFixed(2));
      }}
      onPointerLeave={(event) => {
        event.currentTarget.style.setProperty("--rx", "0");
        event.currentTarget.style.setProperty("--ry", "0");
      }}
    >
      <span className="rz-store-pieceimg">
        <img src={product.image} alt="" decoding="async" />
        {!product.available && <span className="rz-store-sold">Sold out</span>}
      </span>
      <b>{product.title}</b>
      <span className="rz-store-price">{cad(product.price)}</span>
    </button>
  );
}

function ProductDialog({
  product,
  onClose,
  onAdd,
}: {
  product: ShopProduct;
  onClose: () => void;
  onAdd: (line: BagLine) => void;
}) {
  const quiet = useQuiet();
  const starting = firstAvailable(product);
  const [variantId, setVariantId] = useState(starting?.id || "");
  const [qty, setQty] = useState(1);
  const [shot, setShot] = useState(0);
  const [added, setAdded] = useState(false);
  const variant = product.variants.find((row) => row.id === variantId) || starting;
  const label = variant ? variantLabel(variant.title) : "";
  const photo = product.images[shot] || product.image;

  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);

  return (
    <div className="rz-store-shade is-product" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-labelledby="shop-piece-title" className="rz-store-dialog" onClick={(event) => event.stopPropagation()}>
        <div className="rz-store-dialog-photo">
          <img src={photo} alt={product.title} />
        </div>
        <div className="rz-store-dialog-copy">
          <header>
            <p>{collectionTitle(product.collection)}</p>
            <h2 id="shop-piece-title">{product.title}</h2>
            <p className="rz-store-dialog-price">{variant ? cad(variant.price) : cad(product.price)}</p>
          </header>
          {product.images.length > 1 && (
            <div className="rz-store-thumbs">
              {product.images.map((src, index) => (
                <button key={src} type="button" className={index === shot ? "is-on" : ""} aria-label={`Photo ${index + 1}`} onClick={() => setShot(index)}>
                  <img src={src} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          )}
          {product.variants.length > 1 && (
            <label className="rz-store-field">
              Size
              <select
                aria-label={`Options for ${product.title}`}
                value={variantId}
                onChange={(event) => { setVariantId(event.target.value); setAdded(false); }}
              >
                {product.variants.map((row) => (
                  <option key={row.id} value={row.id}>
                    {variantLabel(row.title) || product.title}{row.available ? "" : ", Sold out"}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="rz-store-qty" aria-label="Quantity">
            <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => { setQty((n) => Math.max(1, n - 1)); setAdded(false); }}>−</button>
            <span>{qty}</span>
            <button type="button" aria-label="Increase quantity" disabled={qty >= 9} onClick={() => { setQty((n) => Math.min(9, n + 1)); setAdded(false); }}>+</button>
          </div>
          <div className="rz-store-actions">
            <button
              type="button"
              className="rz-store-buy"
              disabled={!variant?.available}
              onClick={() => {
                if (!variant?.available) return;
                onAdd({
                  variantId: variant.id,
                  handle: product.handle,
                  title: product.title,
                  variant: label,
                  price: variant.price,
                  image: product.image,
                  qty,
                });
                setAdded(true);
              }}
            >
              {variant?.available ? (added && !quiet ? "Added" : "Add to bag") : "Sold out"}
            </button>
            <button
              type="button"
              className="rz-store-buy is-line"
              disabled={!variant?.available}
              onClick={() => { if (variant?.available) openStore(cartPermalink([{ id: variant.id, qty }])); }}
            >
              Buy now
            </button>
          </div>
          {added && <p className="rz-store-note" role="status">Added to bag.</p>}
          <a className="rz-store-link" href={productUrl(product.handle)} target="_blank" rel="noopener noreferrer">View on rhozeland.shop</a>
          <button type="button" className="rz-store-close" onClick={onClose}>Close</button>
        </div>
      </section>
    </div>
  );
}

function CartDrawer({ lines, onClose, onQty }: { lines: BagLine[]; onClose: () => void; onQty: (id: string, qty: number) => void }) {
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const href = cartPermalink(lines.map((line) => ({ id: line.variantId, qty: line.qty })));
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  return (
    <div className="rz-store-shade" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label="Bag" className="rz-store-drawer" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>Bag</h2>
          <button type="button" className="rz-store-close" onClick={onClose}>Close</button>
        </header>
        <div className="rz-store-lines">
          {!lines.length && <p>Your bag is empty.</p>}
          {lines.map((line) => (
            <article key={line.variantId}>
              {line.image && <img src={line.image} alt="" />}
              <div>
                <h3>{line.title}</h3>
                <p>{[line.variant, cad(line.price)].filter(Boolean).join(" · ")}</p>
                <div className="rz-store-qty">
                  <button type="button" aria-label={`Decrease ${line.title}`} onClick={() => onQty(line.variantId, line.qty - 1)}>−</button>
                  <span>{line.qty}</span>
                  <button type="button" aria-label={`Increase ${line.title}`} disabled={line.qty >= 9} onClick={() => onQty(line.variantId, line.qty + 1)}>+</button>
                  <button type="button" className="rz-store-remove" onClick={() => onQty(line.variantId, 0)}>Remove</button>
                </div>
              </div>
            </article>
          ))}
        </div>
        <footer>
          <p>Shipping and taxes are confirmed at checkout.</p>
          <button type="button" className="rz-store-buy" disabled={!count} onClick={() => openStore(href)}>Checkout</button>
        </footer>
      </section>
    </div>
  );
}

export default function ShopPage() {
  const quiet = useQuiet();
  const narrow = useNarrow();
  const params = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
  const initialHandle = params.get("product");
  const asked = collectionFromQuery(params.get("collection") || "");
  const fromProduct = initialHandle ? SNAPSHOT.find((product) => product.handle === initialHandle)?.collection : undefined;
  const [products, setProducts] = useState<ShopProduct[]>(SNAPSHOT);
  const [filter, setFilter] = useState<CollectionId | "all">(asked === "all" && fromProduct ? fromProduct : asked);
  const [handle, setHandle] = useState<string | null>(initialHandle);
  const [lines, setLines] = useState<BagLine[]>(readBag);
  const [cartOpen, setCartOpen] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const portal = portalReady ? shopPortal() : null;
  const active = handle ? products.find((product) => product.handle === handle) || null : null;
  const mood = (filter === "all" ? COLLECTIONS[0].id : filter);
  const counts = Object.fromEntries(COLLECTIONS.map((collection) => [collection.id, productsIn(products, collection.id).length])) as Record<CollectionId, number>;

  useEffect(() => {
    document.title = filter === "all" ? "Shop | Rhozeland" : `${collectionTitle(filter)} | Shop | Rhozeland`;
    document.documentElement.classList.add("release-mode");
    setPortalReady(true);
    if (!document.getElementById("rz-shop-archivo")) {
      const link = document.createElement("link");
      link.id = "rz-shop-archivo";
      link.rel = "stylesheet";
      link.href = FONT;
      document.head.appendChild(link);
    }
  }, [filter]);

  useEffect(() => {
    if (!active && !cartOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [active, cartOpen]);

  useEffect(() => {
    try { localStorage.setItem(BAG_KEY, JSON.stringify(lines)); } catch { /* The bag still works for this visit. */ }
  }, [lines]);

  useEffect(() => {
    const sync = () => {
      const next = new URLSearchParams(location.search);
      const collection = collectionFromQuery(next.get("collection") || "");
      const product = next.get("product");
      const known = product ? products.find((row) => row.handle === product)?.collection : undefined;
      setFilter(collection === "all" && known ? known : collection);
      setHandle(product);
    };
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [products]);

  useEffect(() => {
    let on = true;
    (async () => {
      let live = await loadLiveCatalog(fetch, import.meta.env.DEV);
      if (!on) return;
      if (live.every((rows) => rows == null)) {
        try {
          const { data, error } = await supabase.functions.invoke("shop-catalog");
          if (!error) {
            const edged = fromEdge(data);
            if (edged) live = edged;
          }
        } catch {
          // The committed snapshot stays on the page.
        }
      }
      if (!on) return;
      setProducts(mergeCatalog(SNAPSHOT, live));
    })();
    return () => { on = false; };
  }, []);

  function openCollection(id: CollectionId) {
    history.pushState({ shop: "collection", id }, "", shopPath(id, null));
    setFilter(id);
    setHandle(null);
    setCartOpen(false);
    window.scrollTo(0, 0);
  }

  function backToCollections() {
    if (history.state?.shop === "collection" || history.state?.shop === "product") {
      history.back();
      return;
    }
    history.pushState({ shop: "home" }, "", shopPath("all", null));
    setFilter("all");
    setHandle(null);
    window.scrollTo(0, 0);
  }

  function openProduct(product: ShopProduct) {
    history.pushState({ shop: "product" }, "", shopPath(product.collection, product.handle));
    setFilter(product.collection);
    setHandle(product.handle);
    setCartOpen(false);
  }

  function closeProduct() {
    if (history.state?.shop === "product") {
      history.back();
      return;
    }
    history.replaceState(history.state, "", shopPath(filter, null));
    setHandle(null);
  }

  const rows = filter === "all" ? [] : productsIn(products, filter);

  return (
    <Shell className="rz-shop2-shell">
      <LiveField color={COLLECTION_ART[mood].color} quiet={quiet} />
      <div className="rz-shop2">
        <BagButton count={count} onClick={() => {
          if (handle) {
            history.replaceState(history.state?.shop === "product" ? { shop: "collection" } : history.state, "", shopPath(filter, null));
            setHandle(null);
          }
          setCartOpen(true);
        }} />
        <div className="rz-store-hud" aria-hidden="true">
          <span>Rhozeland</span>
          <span>Velocity <b data-vel>0.00</b></span>
        </div>
        {filter === "all" ? (
          <CollectionCarousel counts={counts} quiet={Boolean(quiet)} narrow={narrow} onOpen={openCollection} />
        ) : (
          <section className="rz-store-coll" aria-labelledby="shop-coll-title">
            <button type="button" className="rz-store-back" onClick={backToCollections}>Collections</button>
            <header className="rz-store-collhead">
              <h1 id="shop-coll-title">{collectionTitle(filter)}</h1>
              <p>{rows.length} products</p>
            </header>
            {rows.length ? (
              <ul className="rz-store-grid">
                {rows.map((product) => (
                  <li key={product.handle}>
                    <ProductCard product={product} onOpen={openProduct} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rz-store-empty">Nothing in this line right now.</p>
            )}
          </section>
        )}
      </div>
      {portal && active && createPortal(
        <ProductDialog
          key={active.handle}
          product={active}
          onClose={closeProduct}
          onAdd={(line) => setLines((current) => addLine(current, line))}
        />,
        portal,
      )}
      {portal && cartOpen && createPortal(
        <CartDrawer
          lines={lines}
          onClose={() => setCartOpen(false)}
          onQty={(id, qty) => setLines((current) => setLineQty(current, id, qty))}
        />,
        portal,
      )}
    </Shell>
  );
}
