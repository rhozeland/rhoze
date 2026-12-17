// Presentational pieces of the v2 project page (case study and lighter archive form). No data access here.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import InterviewClips from "./InterviewClips";
import { BadgeCheck, Check, Copy, Camera, Clapperboard, Film, Handshake, Instagram, Layers, Mic, Play, Scissors, Sparkles, Users, ArrowUpRight, type LucideIcon } from "lucide-react";
import { coverChain, shortKey, type BtsClip, type BtsStep, type CaseChapter, type RhozeosStamp } from "./case-study";
import "./case-study.css";

/**
 * The film sits full width at the top of a project page. A poster shows first.
 * A local file plays muted on a loop. A YouTube film starts muted once the poster is up.
 * Reduced motion stays on the poster until the visitor presses play.
 */
export function CaseMedia({ youtube, video, cover, ratio, title, fit, focus }: { youtube?: string; video?: string; cover?: string | null; ratio?: string; title: string; fit?: "contain"; focus?: string }) {
  const [rw, rh] = (ratio || "").split("/").map(Number);
  const hint = rw > 0 && rh > 0 ? rw / rh : 0;
  const chain = youtube && hint && hint < 1 ? [cover || ""].filter(Boolean) : coverChain(youtube, cover);
  const [i, setI] = useState(0);
  const [size, setSize] = useState<{ w: number; h: number }>();
  const [on, setOn] = useState(false);
  const [dead, setDead] = useState(false);
  const clip = useRef<HTMLVideoElement>(null);
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // A phone ignores play() that was not started by a tap. The button stays up until that tap.
  const coarse = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
  useEffect(() => { setI(0); setSize(undefined); setDead(false); setOn(false); }, [youtube, cover, video]);
  // Poster paints first. A desktop may start on its own. A phone waits for the tap.
  useEffect(() => { if (!reduced && !coarse && (youtube || (video && !dead))) setOn(true); }, [reduced, coarse, youtube, video, dead]);
  const poster = i < chain.length ? chain[i] : "";
  // A dead file must not erase the frame. The poster stays and fills it.
  if (!poster && !youtube && (!video || dead)) return null;
  // The cover frame is always 16:9. A tall or wide file is cropped, not letterboxed.
  const shape = 16 / 9;
  const still = <img className="rz-cs-poster" src={poster} alt="" decoding="async" onError={() => setI(i + 1)}
    onLoad={(e) => { const el = e.currentTarget; if (el.naturalWidth <= 120 && i + 1 < chain.length) setI(i + 1); else if (el.naturalWidth) setSize({ w: el.naturalWidth, h: el.naturalHeight }); }} />;
  const playLocal = Boolean(video && !youtube && !dead);
  // The tap itself calls play(), in this same turn, so iOS and Android accept it.
  const start = () => {
    const v = clip.current;
    if (v) {
      v.muted = true;
      v.playsInline = true;
      void v.play().then(() => flushSync(() => setOn(true))).catch(() => undefined);
      return;
    }
    flushSync(() => setOn(true));
  };
  return <figure className={`rz-cs-cover rz-cs-stage${shape < 0.99 ? " is-tall" : ""}${shape > 2 ? " is-band" : ""}${Math.abs(shape - 1) < 0.04 ? " is-square" : ""}`}>
    <div className="rz-cs-frame" style={{ "--r": shape, ...(focus ? { "--rz-focus": focus } : {}) } as CSSProperties}>
      {poster && still}
      {playLocal && <video ref={clip} src={video} poster={poster || undefined} autoPlay={!reduced && !coarse} muted loop playsInline preload="metadata" aria-label={title} onError={() => setDead(true)} onClick={start} />}
      {/* YouTube error 153 is a missing Referer. This policy sends the site origin. */}
      {youtube && on && <iframe src={`https://www.youtube-nocookie.com/embed/${youtube}?autoplay=1&mute=1&rel=0&playsinline=1`} title={title} referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />}
      {(youtube || playLocal) && !on && <button type="button" className="rz-cs-hit" onClick={start} aria-label={`Play ${title}`}><span className="rz-cs-play" aria-hidden><Play size={24} fill="currentColor" strokeWidth={0} /></span></button>}
    </div>
  </figure>;
}

/** RhozeOS card on every project page: a stamp when a real record exists, otherwise a quiet hand-off strip. */
export function RhozeosCard({ stamp }: { stamp: RhozeosStamp | null; appBase?: string }) {
  const [copied, setCopied] = useState("");
  const copy = async (v: string) => { try { await navigator.clipboard.writeText(v); setCopied(v); setTimeout(() => setCopied(""), 1800); } catch { /* clipboard blocked */ } };
  if (!stamp) return null;
  const rows = [["Mint", stamp.mint], ["Signature", stamp.signature]].filter(([, v]) => v);
  return <div className="rz-cs-os is-verified">
    <div className="rz-cs-os-head"><BadgeCheck size={20} strokeWidth={1.75} aria-hidden /><b>Verified on RhozeOS</b><span className="rz-mono">{stamp.network}</span></div>
    <dl>{rows.map(([label, value]) => <div key={label}><dt className="rz-mono">{label}</dt><dd><span title={value}>{shortKey(value)}</span>
      <button type="button" onClick={() => copy(value)} aria-label={copied === value ? `${label} copied` : `Copy ${label.toLowerCase()}`} title={copied === value ? "Copied" : "Copy"}>{copied === value ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}</button></dd></div>)}</dl>
    <div className="rz-cs-actions">
      <a className="rz-pill" href={stamp.pitchUrl} target="_blank" rel="noopener noreferrer">View on RhozeOS <ArrowUpRight aria-hidden /></a>
      <a className="rz-pill rz-pill--glass" href={stamp.explorerUrl} target="_blank" rel="noopener noreferrer">View on Solana Explorer <ArrowUpRight aria-hidden /></a>
    </div>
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
    muted loop playsInline preload="none" aria-label={clip.label} disablePictureInPicture
    onClick={(e) => { const v = e.currentTarget; v.muted = true; v.playsInline = true; if (v.paused) void v.play().catch(() => undefined); }} />;
}

/** One still. An ultrawide file keeps its own ratio in a full-width band instead of a 16:9 box. */
function GalleryFrame({ src, title, index, onOpen }: { src: string; title: string; index: number; onOpen: () => void }) {
  const [ratio, setRatio] = useState(0);
  const band = ratio > 2.05;
  // A tall photo gets a tall tile, so it is not letterboxed inside a wide frame.
  const portrait = ratio > 0 && ratio < 0.95;
  return <li className={band ? "is-band" : portrait ? "is-portrait" : ""}>
    <button type="button" onClick={onOpen} aria-label={`Open photo ${index + 1} of ${title}`}>
      <img src={src} alt={`${title}, photo ${index + 1}`} loading="lazy" decoding="async" style={band ? { aspectRatio: String(ratio) } : undefined}
        onLoad={(e) => { const el = e.currentTarget; if (el.naturalWidth) setRatio(el.naturalWidth / el.naturalHeight); }} />
    </button>
  </li>;
}

/** Real photo set. Clicking a frame opens a lightbox. Gallery folders, project stills, and Runner's Club thumbs only. */
export function CaseGallery({ images, title, product }: { images: string[]; title: string; product?: boolean }) {
  // Finals live under /media/cases as well as the older gallery folders.
  const photos = images.filter((src) => /^\/galleries\/[a-z0-9-]+\/[a-z0-9._-]+$/i.test(src) || /^\/projects\/[a-z0-9-]+\/stills\/[a-z0-9._-]+$/i.test(src) || /^\/media\/cases\/[a-z0-9-]+\/(?:[a-z0-9-]+\/)?[a-z0-9._-]+$/i.test(src) || /^\/images\/rc\d-thumb\.webp$/i.test(src));
  const [open, setOpen] = useState<number | null>(null);
  useEffect(() => {
    if (open == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((n) => (n == null ? n : (n + 1) % photos.length));
      if (e.key === "ArrowLeft") setOpen((n) => (n == null ? n : (n + photos.length - 1) % photos.length));
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [open, photos.length]);
  if (!photos.length) return null;
  return <>
    <ul className={`rz-cs-gallery${product ? " is-product" : ""}`}>
      {photos.map((src, i) => <GalleryFrame key={src} src={src} title={title} index={i} onOpen={() => setOpen(i)} />)}
    </ul>
    {open != null && <div className="rz-cs-light" role="dialog" aria-modal="true" aria-label={`${title} gallery`}>
      <button type="button" className="rz-cs-light-x" onClick={() => setOpen(null)}>Close</button>
      <button type="button" className="rz-cs-light-nav" onClick={() => setOpen((open + photos.length - 1) % photos.length)} aria-label="Previous photo">Prev</button>
      <img src={photos[open]} alt={`${title}, photo ${open + 1} of ${photos.length}`} />
      <button type="button" className="rz-cs-light-nav" onClick={() => setOpen((open + 1) % photos.length)} aria-label="Next photo">Next</button>
    </div>}
  </>;
}

/** Playable Spotify, Apple Music, or YouTube frame. Height follows the host so it stays usable on a phone. */
export function MusicEmbed({ url, title, note }: { url: string; title: string; note?: { image: string; label: string } | null }) {
  const video = /youtube\.com\/embed\//.test(url);
  const tall = /spotify\.com/.test(url);
  return <div className={`rz-cs-player${video ? " is-video" : ""}${tall ? " is-tall" : ""}`}>
    <iframe src={url} title={`Listen to ${title}`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
    {note && <a className="rz-cs-player-note" href="/project/meesch-rhoze-podcast-ep17"><img src={note.image} alt="" /><span>{note.label}</span></a>}
  </div>;
}

type ChapterFilm = NonNullable<CaseChapter["films"]>[number];

function verticalFilm(film: ChapterFilm) {
  return (film.ratio || "").replace(/\s/g, "") === "9/16";
}

/** One vertical piece and nothing else beside it. Photos can then fill the empty side. */
function loneVertical(chapter: CaseChapter) {
  const clips = chapter.clips || [];
  const films = chapter.films || [];
  const tallClips = clips.filter((clip) => clip.orientation === "portrait");
  const tallFilms = films.filter(verticalFilm);
  const wide = clips.length - tallClips.length + films.length - tallFilms.length;
  if (wide > 0 || tallClips.length + tallFilms.length !== 1) return null;
  return { clip: tallClips[0], film: tallFilms[0] };
}

function FilmFigure({ film, reduced }: { film: ChapterFilm; reduced: boolean }) {
  return <figure>
    {film.src
      ? <video src={film.src} poster={film.poster} muted loop playsInline autoPlay={!reduced} controls={reduced} preload="metadata" aria-label={film.label} style={{ aspectRatio: (film.ratio || "16/9").replace("/", " / ") }} />
      : <img src={film.poster} alt={film.label} style={{ aspectRatio: (film.ratio || "16/9").replace("/", " / ") }} />}
    <figcaption>{film.label}</figcaption>
  </figure>;
}

/** One shoot at a time. A shoot with no pictures or films is left out, so the page never shows an empty block. */
export function CaseChapters({ chapters }: { chapters: CaseChapter[] }) {
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // A photo-only block that follows a lone vertical film belongs in that film's row.
  const folded: CaseChapter[] = [];
  chapters.forEach((chapter) => {
    const prev = folded[folded.length - 1];
    const photosOnly = !chapter.clips?.length && !chapter.films?.length && chapter.photos.length > 0;
    if (photosOnly && prev && !prev.photos.length && loneVertical(prev)) {
      folded[folded.length - 1] = { ...prev, photos: chapter.photos };
      return;
    }
    if (chapter.photos?.length || chapter.films?.length || chapter.clips?.length) folded.push(chapter);
  });
  return <div className="rz-cs-chapters">{folded.map((chapter) => {
    const lone = loneVertical(chapter);
    const pair = !!lone && chapter.photos.length > 0;
    // Four stills sit beside the film. Any further stills continue in the row underneath.
    const beside = pair ? chapter.photos.slice(0, 4) : [];
    const below = pair ? chapter.photos.slice(4) : chapter.photos;
    const showDate = !!chapter.date && !chapter.title.toLowerCase().includes(chapter.date.toLowerCase());
    return <section key={chapter.title} className="rz-cs-chapter">
      {showDate && <p className="rz-mono">{chapter.date}</p>}
      {/* Same small uppercase label the Rising Phoenix sections use, sitting close to the work. */}
      <h2 className="rz-mono">{chapter.title}</h2>
      {chapter.note && <p>{chapter.note}</p>}
      {pair && <div className="rz-cs-pair">
        {lone.clip ? <InterviewClips items={[lone.clip]} /> : lone.film && <FilmFigure film={lone.film} reduced={reduced} />}
        <ul className="rz-cs-pair-photos">{beside.map((src) => <li key={src}><img src={src} alt="" loading="lazy" decoding="async" /></li>)}</ul>
      </div>}
      {!pair && !!chapter.clips?.length && <InterviewClips items={chapter.clips} />}
      {!pair && !!chapter.films?.length && <div className="rz-cs-chapter-films">{chapter.films.map((film) => <FilmFigure key={film.poster} film={film} reduced={reduced} />)}</div>}
      {!!below.length && <ul className="rz-cs-chapter-photos">{below.map((src) => <li key={src}><img src={src} alt="" loading="lazy" decoding="async" /></li>)}</ul>}
    </section>;
  })}</div>;
}

/** "How we made it": numbered steps, each with its real footage. */
export function HowWeMadeIt({ steps }: { steps: BtsStep[] }) {
  return <ol className="rz-cs-made">{steps.map((s, i) => <li key={s.step}>
    <div className="rz-cs-made-head"><i>{String(i + 1).padStart(2, "0")}</i><h3>{s.step}</h3>{s.caption && <p>{s.caption}</p>}
      {s.link && <a className="rz-pill rz-pill--glass" href={s.link.href} target="_blank" rel="noopener noreferrer">{/instagram/i.test(s.link.href) ? <Instagram aria-hidden /> : <ArrowUpRight aria-hidden />}{s.link.label}</a>}</div>
    <div className="rz-cs-made-row" data-n={s.media.length}>{s.media.map((m) => <MadeClip key={m.src} clip={m} />)}</div>
  </li>)}</ol>;
}
