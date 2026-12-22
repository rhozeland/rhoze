// Home "Work" grid: commercials, music videos and events in one filterable grid, read from /case-studies.json as written.
import { forwardRef, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { isArchiveOnly, isHiddenPublic } from "@/lib/hidden-public";
import { WORK_CATEGORIES, filterWork, hoverClip, type CaseStudy, type MoreCovered } from "@/create/case-study";

const spring = { type: "spring", stiffness: 380, damping: 34, mass: 0.9 } as const;

// forwardRef: AnimatePresence measures each card before it leaves the grid.
const WorkCard = forwardRef<HTMLAnchorElement, { c: CaseStudy }>(function WorkCard({ c }, ref) {
  const video = useRef<HTMLVideoElement>(null);
  const [live, setLive] = useState(false);
  const clip = hoverClip(c);
  // A cover supplied for the grid (/covers/) leads; older entries keep YouTube's full-size frame with their own cover as the fallback.
  const chain = useMemo(() => (c.cover?.startsWith("/covers/") || !c.youtube ? [c.cover || ""] : [`https://i.ytimg.com/vi/${c.youtube}/maxresdefault.jpg`, c.cover || ""]).filter(Boolean), [c.cover, c.youtube]);
  const [i, setI] = useState(0);
  const play = () => { const v = video.current; if (!v || !clip) return; if (!v.src) v.src = clip; v.play().then(() => setLive(true)).catch(() => {}); };
  const stop = () => { video.current?.pause(); setLive(false); };
  const chips = [c.category, ...(c.discipline || []).slice(0, 2)].filter(Boolean) as string[];
  return <motion.a ref={ref} layout href={`/project/${encodeURIComponent(c.slug)}`} className={`rz-work-card${live ? " is-live" : ""}`}
    initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={spring}
    onPointerEnter={play} onPointerLeave={stop} onFocus={play} onBlur={stop}>
    <span className="rz-work-media">
      {chain[i] && <img src={chain[i]} alt={`${c.title}, ${c.client}`} width={1600} height={900} loading="lazy" decoding="async"
        onError={() => setI(Math.min(i + 1, chain.length - 1))} onLoad={(e) => { if (e.currentTarget.naturalWidth <= 120 && i + 1 < chain.length) setI(i + 1); }} />}
      {clip && <video ref={video} muted loop playsInline preload="none" tabIndex={-1} aria-hidden disablePictureInPicture />}
    </span>
    <span className="rz-work-body">
      <span className="rz-work-title">{c.title}</span>
      <span className="rz-work-meta">{[c.client !== c.title ? c.client : "", c.date || c.released].filter(Boolean).join(" · ")}</span>
      <span className="rz-chips">{chips.map((t) => <span key={t}>{t}</span>)}</span>
    </span>
  </motion.a>;
});

export function WorkGrid() {
  const [all, setAll] = useState<CaseStudy[]>([]);
  const [more, setMore] = useState<MoreCovered[]>([]);
  const [filter, setFilter] = useState<string>("All");
  useEffect(() => {
    let on = true;
    fetch("/case-studies.json").then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!on || !d) return;
      setAll((d.caseStudies || []).filter((c: CaseStudy) => c?.slug && c.title && c.cover && !isArchiveOnly(c) && !isHiddenPublic(c)));
      setMore(d.moreCovered || []);
    }).catch(() => {});
    return () => { on = false; };
  }, []);
  const shown = useMemo(() => filterWork(all, filter), [all, filter]);
  return <MotionConfig reducedMotion="user">
    <LayoutGroup>
      <div className="rz-work-filters" role="group" aria-label="Filter work by category">
        {["All", ...WORK_CATEGORIES].map((f) => <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
          {filter === f && <motion.span layoutId="rz-work-pill" className="rz-work-pill" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <span>{f}</span>
        </button>)}
      </div>
      <motion.div layout className="rz-work-grid" transition={spring}>
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((c) => <WorkCard key={c.slug} c={c} />)}
        </AnimatePresence>
      </motion.div>
    </LayoutGroup>
    {more.length > 0 && <div className="rz-work-more">
      <h3 className="rz-mono">More we have run and covered</h3>
      <ul>{more.map((m) => <li key={m.title}>
        {m.href ? <a href={m.href} target="_blank" rel="noopener noreferrer">{m.title}<ArrowUpRight size={16} aria-hidden /></a> : <b>{m.title}</b>}
        <span>{[m.date, m.venue].filter(Boolean).join(", ")}</span>
      </li>)}</ul>
    </div>}
  </MotionConfig>;
}

export function mountWorkGrid(el: HTMLElement) { createRoot(el).render(<WorkGrid />); }
