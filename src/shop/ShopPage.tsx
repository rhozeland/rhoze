// /shop is a lookbook, then the live rhozeland.shop collections.
// Buying opens the Online Store cart for the chosen variant.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Shell } from "@/create/shared";
import { supabase } from "@/integrations/supabase/client";
import {
  CATALOG,
  HERO_STILL,
  HOVER_STILL,
  LOOK,
  applyLive,
  banned,
  money,
  productUrl,
  shopImage,
  type LookStill,
  type Piece,
} from "./lookbook";
import {
  COLLECTIONS,
  SNAPSHOT,
  addLine,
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
import "./shop-page.css";

const liftSpring = { type: "spring" as const, stiffness: 320, damping: 26, mass: 0.7 };
const pressSpring = { type: "spring" as const, stiffness: 620, damping: 28, mass: 0.45 };
const BAG_KEY = "rhozeland-shop-bag";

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

function LookCard({ still, piece, layout }: { still: LookStill; piece?: Piece; layout: string }) {
  const quiet = useQuiet();
  const img = (
    <img
      src={still.file}
      alt={piece ? "" : still.alt}
      style={{ objectPosition: still.focal }}
      loading="lazy"
      decoding="async"
    />
  );
  if (!piece) return <figure className={`rz-look-card is-${layout}`}>{img}</figure>;
  const price = money(piece.price, piece.priceMax);
  return (
    <motion.a
      className={`rz-look-card is-${layout}`}
      href={productUrl(piece.handle)}
      target="_blank"
      rel="noopener noreferrer"
      whileHover={quiet ? undefined : { y: -6 }}
      transition={liftSpring}
    >
      {img}
      <span className="rz-look-chip">
        <b>{piece.title}</b>
        <span>{price}</span>
      </span>
      <span className="rz-sr">Opens in a new tab.</span>
    </motion.a>
  );
}

function ProductCard({ product, onOpen }: { product: ShopProduct; onOpen: (product: ShopProduct) => void }) {
  const quiet = useQuiet();
  const wear = HOVER_STILL[product.handle];
  const price = money(product.price, product.priceMax);
  return (
    <motion.button
      type="button"
      className={`rz-shop-card${product.available ? "" : " is-sold"}`}
      data-handle={product.handle}
      data-collection={product.collection}
      onClick={() => onOpen(product)}
      whileHover={quiet ? undefined : { y: -8 }}
      whileTap={quiet ? undefined : { scale: 0.985 }}
      transition={liftSpring}
    >
      <span className="rz-shop-frame">
        <img className="rz-shop-pack" src={product.image} alt="" loading="lazy" decoding="async" />
        {wear && (
          <img className="rz-shop-wear" src={wear.file} alt="" style={{ objectPosition: wear.focal }} loading="lazy" decoding="async" />
        )}
        {!product.available && <span className="rz-sold">Sold out</span>}
      </span>
      <span className="rz-shop-line">{collectionTitle(product.collection)}</span>
      <b>{product.title}</b>
      <span className="rz-shop-price">{price}</span>
    </motion.button>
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

  const line = (): BagLine | null => {
    if (!variant) return null;
    return {
      variantId: variant.id,
      handle: product.handle,
      title: product.title,
      variant: label,
      price: variant.price,
      image: product.image,
      qty,
    };
  };

  return (
    <div className="rz-shop-shade is-product" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-piece-title"
        className="rz-shop-dialog"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="rz-shop-dialog-photo">
          <img src={photo} alt={product.title} />
        </div>
        <div className="rz-shop-dialog-copy">
          <header>
            <p className="rz-mono">{collectionTitle(product.collection)}</p>
            <h2 id="shop-piece-title">{product.title}</h2>
            <p className="rz-shop-dialog-price">{variant ? money(variant.price) : money(product.price, product.priceMax)}</p>
          </header>
          {product.images.length > 1 && (
            <div className="rz-shop-thumbs">
              {product.images.map((src, index) => (
                <button key={src} type="button" className={index === shot ? "is-on" : ""} aria-label={`Photo ${index + 1}`} onClick={() => setShot(index)}>
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
          {product.variants.length > 1 && (
            <label className="rz-shop-field">
              Option
              <select
                aria-label={`Options for ${product.title}`}
                value={variantId}
                onChange={(event) => { setVariantId(event.target.value); setAdded(false); }}
              >
                {product.variants.map((row) => (
                  <option key={row.id} value={row.id}>
                    {variantLabel(row.title) || product.title}{row.available ? "" : " — Sold out"}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="rz-shop-qty" aria-label="Quantity">
            <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => { setQty((n) => Math.max(1, n - 1)); setAdded(false); }}>−</button>
            <span>{qty}</span>
            <button type="button" aria-label="Increase quantity" disabled={qty >= 9} onClick={() => { setQty((n) => Math.min(9, n + 1)); setAdded(false); }}>+</button>
          </div>
          <div className="rz-shop-actions">
            <motion.button
              type="button"
              className="rz-shop-buy"
              disabled={!variant?.available}
              whileTap={quiet ? undefined : { scale: 0.98 }}
              transition={pressSpring}
              onClick={() => {
                const next = line();
                if (!next || !variant?.available) return;
                onAdd(next);
                setAdded(true);
              }}
            >
              {variant?.available ? "Add to cart" : "Sold out"}
            </motion.button>
            <button
              type="button"
              className="rz-shop-buy is-line"
              disabled={!variant?.available}
              onClick={() => { if (variant?.available) openStore(cartPermalink([{ id: variant.id, qty }])); }}
            >
              Buy now
            </button>
          </div>
          {added && <p className="rz-shop-note" role="status">Added to cart.</p>}
          <a className="rz-shop-store" href={productUrl(product.handle)} target="_blank" rel="noopener noreferrer">
            View on rhozeland.shop
          </a>
          <button type="button" className="rz-shop-close" onClick={onClose}>Close</button>
        </div>
      </section>
    </div>
  );
}

function CartDrawer({ lines, onClose, onQty }: { lines: BagLine[]; onClose: () => void; onQty: (id: string, qty: number) => void }) {
  const quiet = useQuiet();
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const href = cartPermalink(lines.map((line) => ({ id: line.variantId, qty: line.qty })));
  useEffect(() => {
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);
  return (
    <div className="rz-shop-shade" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label="Cart" className="rz-shop-drawer" onClick={(event) => event.stopPropagation()}>
        <header>
          <h2>Cart</h2>
          <button type="button" className="rz-shop-close" onClick={onClose}>Close</button>
        </header>
        <div className="rz-shop-lines">
          {!lines.length && <p>Your cart is empty.</p>}
          {lines.map((line) => (
            <article key={line.variantId}>
              {line.image && <img src={line.image} alt="" />}
              <div>
                <h3>{line.title}</h3>
                <p>{[line.variant, money(line.price)].filter(Boolean).join(" · ")}</p>
                <div className="rz-shop-qty">
                  <button type="button" aria-label={`Decrease ${line.title}`} onClick={() => onQty(line.variantId, line.qty - 1)}>−</button>
                  <span>{line.qty}</span>
                  <button type="button" aria-label={`Increase ${line.title}`} disabled={line.qty >= 9} onClick={() => onQty(line.variantId, line.qty + 1)}>+</button>
                  <button type="button" className="rz-shop-remove" onClick={() => onQty(line.variantId, 0)}>Remove</button>
                </div>
              </div>
            </article>
          ))}
        </div>
        <footer>
          <p>Shipping and taxes are confirmed at checkout.</p>
          <motion.button
            type="button"
            className="rz-shop-buy"
            disabled={!count}
            whileTap={quiet ? undefined : { scale: 0.98 }}
            transition={pressSpring}
            onClick={() => openStore(href)}
          >
            Checkout
          </motion.button>
        </footer>
      </section>
    </div>
  );
}

export default function ShopPage() {
  const quiet = useQuiet();
  const [pieces, setPieces] = useState<Piece[]>(() => CATALOG.filter((piece) => !banned(`${piece.title} ${piece.handle} ${piece.image}`)).map((piece) => ({ ...piece, image: shopImage(piece.image, 900) })));
  const [products, setProducts] = useState<ShopProduct[]>(SNAPSHOT);
  const [filter, setFilter] = useState<CollectionId | "all">(() => collectionFromQuery(new URLSearchParams(location.search).get("collection") || ""));
  const [lines, setLines] = useState<BagLine[]>(readBag);
  const [active, setActive] = useState<ShopProduct | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const find = (handle: string | null) => (handle ? pieces.find((piece) => piece.handle === handle) : undefined);
  const count = lines.reduce((sum, line) => sum + line.qty, 0);
  const portal = portalReady ? shopPortal() : null;

  useEffect(() => { document.title = "Shop | Rhozeland"; setPortalReady(true); }, []);
  useEffect(() => {
    if (!active && !cartOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [active, cartOpen]);
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = HERO_STILL.file;
    document.head.appendChild(link);
    return () => link.remove();
  }, []);
  useEffect(() => {
    const asked = new URLSearchParams(location.search).get("collection") || "";
    if (collectionFromQuery(asked) === "all" && !asked) return;
    document.getElementById("shop-products")?.scrollIntoView();
  }, []);
  useEffect(() => {
    try { localStorage.setItem(BAG_KEY, JSON.stringify(lines)); } catch { /* The cart still works for this visit. */ }
  }, [lines]);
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
      const next = mergeCatalog(SNAPSHOT, live);
      setProducts(next);
      setPieces(applyLive(CATALOG, next.map((product) => ({
        handle: product.handle,
        title: product.title,
        images: [{ src: product.image }],
        variants: [
          { price: product.price, available: product.available },
          { price: product.priceMax, available: product.available },
        ],
      }))).map((piece) => ({ ...piece, image: shopImage(piece.image, 900) })));
    })();
    return () => { on = false; };
  }, []);

  function choose(id: CollectionId | "all") {
    const url = new URL(location.href);
    if (id === "all") url.searchParams.delete("collection");
    else url.searchParams.set("collection", collectionTitle(id));
    history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
    setFilter(id);
  }

  const groups = (filter === "all" ? COLLECTIONS : COLLECTIONS.filter((collection) => collection.id === filter))
    .map((collection) => ({ ...collection, rows: productsIn(products, collection.id) }));

  return (
    <Shell className="rz-shop2-shell">
      <div className="rz-shop2">
        <section className="rz-shop-hero" aria-labelledby="shop-hero">
          <motion.div
            className="rz-shop-hero-copy"
            initial={quiet ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={liftSpring}
          >
            <p className="rz-mono">{"{ new drop }"}</p>
            <h1 id="shop-hero">The current collection.</h1>
            <div className="rz-shop-hero-foot">
              <p className="rz-shop-lead">Outerwear, sweats, tees, and denim.</p>
              <motion.a
                className="rz-shop-cta"
                href="#shop-products"
                whileHover={quiet ? undefined : { y: -2 }}
                whileTap={quiet ? undefined : { scale: 0.98 }}
                transition={pressSpring}
              >
                Shop the drop
              </motion.a>
            </div>
          </motion.div>
          <div className="rz-shop-hero-frame">
            <img className="rz-shop-hero-still" src={HERO_STILL.file} alt={HERO_STILL.alt} style={{ objectPosition: HERO_STILL.focal }} decoding="async" fetchPriority="high" />
          </div>
        </section>

        <div className="rz-shop-body">
          <section className="rz-look" aria-labelledby="shop-look">
            <header className="rz-shop-head">
              <p className="rz-mono">{"{ lookbook }"}</p>
              <h2 id="shop-look">The clothes, worn.</h2>
            </header>
            <div className="rz-look-lead">
              <LookCard layout="lead" still={LOOK.tee} piece={find(LOOK.tee.handle)} />
              <LookCard layout="side" still={LOOK.cream} piece={find(LOOK.cream.handle)} />
            </div>
            <LookCard layout="group" still={LOOK.group} piece={find(LOOK.group.handle)} />
            <LookCard layout="wide" still={LOOK.wide} piece={find(LOOK.wide.handle)} />
          </section>

          <section className="rz-rack" id="shop-products" aria-labelledby="shop-rack">
            <header className="rz-rack-bar">
              <div className="rz-shop-head">
                <p className="rz-mono">{"{ shop }"}</p>
                <h2 id="shop-rack">The pieces.</h2>
                <p className="rz-rack-note">Live pieces from rhozeland.shop.</p>
              </div>
              <button type="button" className={`rz-shop-cart-btn${count ? " has-items" : ""}`} onClick={() => { setActive(null); setCartOpen(true); }}>
                Cart ({count})
              </button>
            </header>
            <div className="rz-shop-filters" role="group" aria-label="Collections">
              <button type="button" aria-pressed={filter === "all"} onClick={() => choose("all")}>All</button>
              {COLLECTIONS.map((collection) => (
                <button key={collection.id} type="button" aria-pressed={filter === collection.id} onClick={() => choose(collection.id)}>
                  {collection.title}
                </button>
              ))}
            </div>
            {groups.map((group) => {
              if (!group.rows.length) {
                if (filter === "all") return null;
                return <p key={group.id} className="rz-rack-note">Nothing in this line right now.</p>;
              }
              return (
                <section key={group.id} className="rz-cat" aria-labelledby={`shop-${group.id}`}>
                  <header>
                    <p className="rz-mono">{`{ ${group.title} }`}</p>
                    <h3 id={`shop-${group.id}`}>{group.title}</h3>
                  </header>
                  <ul className="rz-rack-grid">
                    {group.rows.map((product) => (
                      <li key={`${group.id}-${product.handle}`}>
                        <ProductCard product={product} onOpen={(piece) => { setCartOpen(false); setActive(piece); }} />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </section>
        </div>
      </div>
      {portal && active && createPortal(
        <ProductDialog
          key={active.handle}
          product={active}
          onClose={() => setActive(null)}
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
