// Presentational pieces of the v2 project page (case study and lighter archive form). No data access here.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Camera, Clapperboard, Film, Handshake, Instagram, Layers, Mic, Play, Scissors, Sparkles, Users, ArrowUpRight, type LucideIcon } from "lucide-react";
import { coverChain, type BtsClip, type BtsStep } from "./case-study";
import "./case-study.css";

/** Cover that falls back down the chain and is never drawn larger than its file. */
export function CaseCover({ youtube, cover, alt }: { youtube?: string; cover?: string | null; alt: string }) {
  const chain = coverChain(youtube, cover);
  const [i, setI] = useState(0);
  const [max, setMax] = useState<number>();
  useEffect(() => { setI(0); setMax(undefined); }, [youtube, cover]);
  if (i >= chain.length) return null;
  return <figure className="rz-cs-cover rz-glass" style={max ? { maxWidth: max } : undefined}>
    <img src={chain[i]} alt={alt} decoding="async" onError={() => setI(i + 1)}
      onLoad={(e) => { const img = e.currentTarget; if (img.naturalWidth <= 120 && i + 1 < chain.length) setI(i + 1); else setMax(Math.round(img.naturalWidth * 1.15)); }} />
  </figure>;
}

/** Click-to-load YouTube player: nothing from YouTube loads until the visitor presses play. */
export function WatchFacade({ id, title }: { id: string; title: string }) {
  const [on, setOn] = useState(false);
  return <div className="rz-cs-watch">
    {on ? <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`} title={title} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
      : <button type="button" onClick={() => setOn(true)} aria-label={`Play ${title}`}><img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" /><span className="rz-cs-play" aria-hidden><Play size={24} fill="currentColor" strokeWidth={0} /></span></button>}
  </div>;
}

export function SourceLink({ url }: { url: string }) {
  const insta = /instagram\.com/i.test(url);
  const label = insta ? "View on Instagram" : /soundcloud|spotify|music\.apple|bandcamp|audiomack/i.test(url) ? "Listen" : /youtu/i.test(url) ? "Watch on YouTube" : "Open the source";
  return <a className="rz-pill rz-pill--glass" href={url} target="_blank" rel="noopener noreferrer">{insta ? <Instagram aria-hidden /> : <ArrowUpRight aria-hidden />}{label}</a>;
}

const BTS_ICONS: [RegExp, LucideIcon][] = [[/audio|master|mic|vocal|dj|music/i, Mic], [/cut|edit|short-form/i, Scissors], [/shoot|camera|photo|shot/i, Camera], [/partner|sponsor|client/i, Handshake], [/team|crew|emcee|host|community/i, Users], [/film|video|picture/i, Film], [/version|round|pass/i, Layers]];
export const btsIcon = (text: string, i: number): LucideIcon => BTS_ICONS.find(([re]) => re.test(text))?.[1] || [Clapperboard, Sparkles, Film][i % 3];

/** Sticky mono index that follows the section in view. Lists only sections that exist on the page. */
export function CaseIndex({ items }: { items: [string, string][] }) {
  const [active, setActive] = useState(items[0]?.[0]);
  const ids = items.map(([id]) => id).join(",");
  useEffect(() => {
    const els = ids.split(",").map((id) => document.getElementById(id)).filter(Boolean) as HTMLElement[];
    if (!els.length || !("IntersectionObserver" in window)) return;
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
      const first = els.find((el) => seen.get(el.id));
      if (first) setActive(first.id);
    }, { rootMargin: "-25% 0px -55% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [ids]);
  return <nav className="rz-cs-index" aria-label="On this page"><ol>{items.map(([id, label], n) => <li key={id}><a href={`#${id}`} aria-current={active === id ? "true" : undefined}><i>{String(n + 1).padStart(2, "0")}</i>{label}</a></li>)}</ol></nav>;
}

export function CaseSection({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <section id={id} ref={ref} className={`rz-cs-sec${shown ? " in" : ""}`}><h2 className="rz-mono">{label}</h2>{children}</section>;
}

export const paletteStyle = (stops?: string[]): CSSProperties | undefined =>
  stops && stops.length >= 3 ? ({ "--s1": stops[0], "--s2": stops[1], "--s3": stops[2] } as CSSProperties) : undefined;

/** One process clip: nothing loads until it scrolls into view, it plays muted on a loop and pauses again off screen. */
function MadeClip({ clip }: { clip: BtsClip }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [near, setNear] = useState(false);
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    const v = ref.current;
    if (!v || still || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { setNear(true); v.muted = true; requestAnimationFrame(() => v.play().catch(() => {})); } else v.pause();
    }, { rootMargin: "120px 0px", threshold: 0.1 });
    io.observe(v);
    return () => io.disconnect();
  }, [still]);
  const [w, h] = (clip.ratio || "16/9").split("/").map(Number);
  return <video ref={ref} className="rz-cs-made-clip" style={{ aspectRatio: `${w} / ${h}`, flexGrow: w / h } as CSSProperties} src={near ? clip.src : undefined} poster={clip.poster}
    muted loop playsInline preload="none" aria-label={clip.label} disablePictureInPicture />;
}

/** "How we made it": numbered steps, each with its real footage. */
export function HowWeMadeIt({ steps }: { steps: BtsStep[] }) {
  return <ol className="rz-cs-made">{steps.map((s, i) => <li key={s.step}>
    <div className="rz-cs-made-head"><i>{String(i + 1).padStart(2, "0")}</i><h3>{s.step}</h3>{s.caption && <p>{s.caption}</p>}
      {s.link && <a className="rz-pill rz-pill--glass" href={s.link.href} target="_blank" rel="noopener noreferrer">{/instagram/i.test(s.link.href) ? <Instagram aria-hidden /> : <ArrowUpRight aria-hidden />}{s.link.label}</a>}</div>
    <div className="rz-cs-made-row" data-n={s.media.length}>{s.media.map((m) => <MadeClip key={m.src} clip={m} />)}</div>
  </li>)}</ol>;
}
