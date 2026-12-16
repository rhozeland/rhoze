// /shop is a lookbook, then a rack grouped by the kind of clothes.
// Buying always leaves for the product page on rhozeland.shop.
// A banned name is dropped before anything is drawn.
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Shell } from "@/create/shared";
import {
  ALLEY_FILM,
  CATEGORIES,
  CATALOG,
  HERO_STILL,
  HOVER_STILL,
  LOOK,
  STORE_URL,
  applyLive,
  frameStyle,
  money,
  piecesIn,
  productUrl,
  shopImage,
  type LookStill,
  type Piece,
} from "./lookbook";
import "./shop-page.css";

// Same springs as the liquid-glass layer: a short lift, not a linear slide.
const liftSpring = { type: "spring" as const, stiffness: 320, damping: 26, mass: 0.7 };
const pressSpring = { type: "spring" as const, stiffness: 620, damping: 28, mass: 0.45 };

function useQuiet() {
  const reduced = useReducedMotion();
  if (reduced != null) return reduced;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Soft colour drifting behind the paper. Still when motion is reduced.
function Atmosphere() {
  return (
    <div className="rz-shop-bg" aria-hidden="true">
      <span className="rz-shop-blob rz-shop-blob-a" />
      <span className="rz-shop-blob rz-shop-blob-b" />
      <span className="rz-shop-blob rz-shop-blob-c" />
      <span className="rz-shop-blob rz-shop-blob-d" />
    </div>
  );
}

// Poster first. The shared loop helper starts playback only once the film is on screen.
function Film({ src, poster, label, className, eager }: { src: string; poster: string; label: string; className?: string; eager?: boolean }) {
  const quiet = useQuiet();
  if (quiet) {
    return <img className={className} src={poster} alt={label} decoding="async" fetchPriority={eager ? "high" : "low"} />;
  }
  return (
    <video
      className={className}
      data-rz-loop="view"
      muted
      loop
      playsInline
      preload="none"
      poster={poster}
      src={src}
      aria-label={label}
      disablePictureInPicture
    />
  );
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

function ProductCard({ piece }: { piece: Piece }) {
  const quiet = useQuiet();
  const wear = HOVER_STILL[piece.handle];
  const price = money(piece.price, piece.priceMax);
  return (
    <motion.a
      className={`rz-shop-card${piece.available ? "" : " is-sold"}`}
      href={productUrl(piece.handle)}
      target="_blank"
      rel="noopener noreferrer"
      data-handle={piece.handle}
      whileHover={quiet ? undefined : { y: -8 }}
      whileTap={quiet ? undefined : { scale: 0.985 }}
      transition={liftSpring}
    >
      <span className="rz-shop-frame">
        <img className="rz-shop-pack" src={shopImage(piece.image, 900)} alt="" loading="lazy" decoding="async" />
        {/* The wearing photo is a different file from the lookbook, so the hover does not repeat a picture. */}
        {wear && (
          <img className="rz-shop-wear" src={wear.file} alt="" style={{ objectPosition: wear.focal }} loading="lazy" decoding="async" />
        )}
        {!piece.available && <span className="rz-sold">Sold out</span>}
      </span>
      <b>{piece.title}</b>
      <span className="rz-shop-price">{price}</span>
      <span className="rz-sr">Opens in a new tab.</span>
    </motion.a>
  );
}

export default function ShopPage() {
  const quiet = useQuiet();
  const [pieces, setPieces] = useState<Piece[]>(() => CATALOG.map((piece) => ({ ...piece, image: shopImage(piece.image, 900) })));
  const find = (handle: string | null) => (handle ? pieces.find((piece) => piece.handle === handle) : undefined);

  useEffect(() => { document.title = "Shop | Rhozeland"; }, []);
  useEffect(() => {
    // The still is the first paint. The varsity loop stays off this page: its close-up is yellow.
    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = HERO_STILL.file;
    document.head.appendChild(link);
    return () => link.remove();
  }, []);
  useEffect(() => {
    // Old collection links land on the rack, where those pieces still sit.
    const asked = new URLSearchParams(location.search).get("collection") || "";
    if (!/solstalgia/i.test(asked)) return;
    document.getElementById("shop-products")?.scrollIntoView();
  }, []);
  useEffect(() => {
    let on = true;
    fetch(`${STORE_URL}/products.json?limit=250`)
      .then((res) => { if (!res.ok) throw new Error("shop"); return res.json(); })
      .then((data: { products?: Parameters<typeof applyLive>[1] }) => {
        if (on) setPieces(applyLive(CATALOG, data.products || []));
      })
      .catch(() => { /* The committed list stays on the page. */ });
    return () => { on = false; };
  }, []);

  return (
    <Shell className="rz-shop2-shell">
      <Atmosphere />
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
            {/* Subline and button share the bottom edge of the photo. The headline stays above them. */}
            <div className="rz-shop-hero-foot">
              <p className="rz-shop-lead">Outerwear, sweats, tees, and denim.</p>
              {/* Ink pill, the same idea as Start a project. Glass fades out on this pale ground. */}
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
            <img src={HERO_STILL.file} alt={HERO_STILL.alt} style={frameStyle(HERO_STILL)} decoding="async" fetchPriority="high" />
          </div>
        </section>

        <div className="rz-shop-body">
          <section className="rz-look" aria-labelledby="shop-look">
            <header className="rz-shop-head">
              <p className="rz-mono">{"{ lookbook }"}</p>
              <h2 id="shop-look">The clothes, worn.</h2>
            </header>
            <div className="rz-look-lead">
              <LookCard layout="lead" still={LOOK.front} piece={find(LOOK.front.handle)} />
              <LookCard layout="side" still={LOOK.vest} piece={find(LOOK.vest.handle)} />
            </div>
            <div className="rz-look-pair">
              <LookCard layout="grey" still={LOOK.grey} piece={find(LOOK.grey.handle)} />
              <LookCard layout="tee" still={LOOK.tee} piece={find(LOOK.tee.handle)} />
            </div>
            <LookCard layout="group" still={LOOK.group} piece={find(LOOK.group.handle)} />
            {/* The rose film stays 9:16 beside a short line, on the paper. It is not a product. */}
            <section className="rz-alley" aria-label="A person reaching for a rose">
              <div className="rz-alley-frame">
                <Film className="rz-alley-film" {...ALLEY_FILM} />
              </div>
              <div className="rz-alley-copy">
                <p className="rz-mono">{"{ a pause }"}</p>
                <p className="rz-alley-line">She stops for the rose.</p>
              </div>
            </section>
            <div className="rz-look-close">
              <LookCard layout="wide" still={LOOK.wide} piece={find(LOOK.wide.handle)} />
              <LookCard layout="cream" still={LOOK.cream} piece={find(LOOK.cream.handle)} />
            </div>
          </section>

          <section className="rz-rack" id="shop-products" aria-labelledby="shop-rack">
            <header className="rz-shop-head">
              <p className="rz-mono">{"{ shop }"}</p>
              <h2 id="shop-rack">The pieces.</h2>
            </header>
            {CATEGORIES.map((category) => {
              const rows = piecesIn(pieces, category.id);
              if (!rows.length) return null;
              return (
                <section key={category.id} className="rz-cat" aria-labelledby={`shop-${category.id}`}>
                  <header>
                    <p className="rz-mono">{category.kicker}</p>
                    <h3 id={`shop-${category.id}`}>{category.label}</h3>
                  </header>
                  <ul className="rz-rack-grid">
                    {rows.map((piece) => (
                      <li key={piece.handle}><ProductCard piece={piece} /></li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </section>
        </div>
      </div>
    </Shell>
  );
}
