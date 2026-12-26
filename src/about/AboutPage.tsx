import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useReducedMotion, useScroll, useSpring } from "framer-motion";
import { Shell } from "@/create/shared";
import { PodcastBoard } from "@/podcast/PodcastPages";
import { ERAS, TIMELINE_INTRO, type TlMedia } from "./timeline";
import { DepthFrame, Drift, RailFill, Reveal, TimelineSpine } from "./motion";

function Strip({ media, label }: { media: TlMedia[]; label: string }) {
  if (!media.length) return null;
  return (
    <div className="tl-strip" role="list" aria-label={label}>
      {media.map((item) => (
        <DepthFrame className="tl-frame" fill role="listitem" key={item.src + item.alt}>
          <img src={item.src} alt={item.alt} loading="lazy" decoding="async" />
        </DepthFrame>
      ))}
    </div>
  );
}

/** Scroll progress down the history. Reduced motion stays locked to scroll, without spring lag. */
function useStoryProgress(target: RefObject<HTMLDivElement | null>) {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target,
    offset: ["start 0.28", "end 0.72"],
  });
  const smooth = useSpring(scrollYProgress, { stiffness: 140, damping: 28, mass: 0.35, restDelta: 0.001 });
  return reduce ? scrollYProgress : smooth;
}

function useActiveEra(ids: readonly string[]) {
  const [active, setActive] = useState(ids[0] ?? "");
  useEffect(() => {
    const nodes = ids.map((id) => document.getElementById(id)).filter((node): node is HTMLElement => Boolean(node));
    if (!nodes.length || !("IntersectionObserver" in window)) return;
    const seen = new Set<Element>();
    const pick = () => {
      let bestId = "";
      let bestDist = Infinity;
      seen.forEach((el) => {
        const node = el as HTMLElement;
        const dist = Math.abs(node.getBoundingClientRect().top - window.innerHeight * 0.28);
        if (dist < bestDist) {
          bestDist = dist;
          bestId = node.id;
        }
      });
      if (bestId) setActive(bestId);
    };
    const obs = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) seen.add(entry.target);
        else seen.delete(entry.target);
      }
      pick();
    }, { rootMargin: "-16% 0px -40% 0px", threshold: [0, 0.15, 0.35, 0.6] });
    nodes.forEach((node) => obs.observe(node));
    return () => obs.disconnect();
  }, [ids]);
  useEffect(() => {
    const link = document.querySelector<HTMLAnchorElement>('.tl-rail a[aria-current="true"]');
    const rail = link?.closest(".tl-rail");
    if (!link || !(rail instanceof HTMLElement)) return;
    const left = link.offsetLeft - (rail.clientWidth - link.clientWidth) / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollTo({ left: Math.max(0, left), behavior: reduce ? "instant" : "smooth" });
  }, [active]);
  return [active, setActive] as const;
}

export default function AboutPage() {
  const storyRef = useRef<HTMLDivElement>(null);
  const progress = useStoryProgress(storyRef);
  const eraIds = useMemo(() => [...ERAS.map((era) => era.id), "podcast"], []);
  const [active, setActive] = useActiveEra(eraIds);

  useEffect(() => {
    document.title = "About · Rhozeland";
    const run = () => {
      const scan = (window as Window & { rzStoryScan?: () => void }).rzStoryScan;
      scan?.();
      const id = location.hash.replace(/^#/, "");
      if (!id) return;
      document.getElementById(id)?.scrollIntoView({ block: "start", behavior: "instant" });
    };
    run();
    const timer = window.setTimeout(run, 400);
    window.addEventListener("load", run);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("load", run);
    };
  }, []);

  return (
    <Shell className="tl-shell">
      <article className="tl-page" data-tl-live="">
        <header className="tl-open">
          <Reveal>
            <p className="tl-kicker">Toronto content house</p>
          </Reveal>
          <Reveal delay={0.05}>
            <Drift range={12}>
              <h1 id="story-title">About</h1>
            </Drift>
          </Reveal>
          {/* Four lanes, so a first visit can see how the house actually works. */}
          <Reveal delay={0.08}>
            <ul className="tl-lanes">
              <li><b>Artists</b><span>Films, performances and the pictures that carry a release. Sefra, Lucky Charm, Ooak.</span></li>
              <li><b>Live events</b><span>Concerts, conferences and nights, covered while they happen. Rising Phoenix, After The Night Ends, Toronto Blockchain Week.</span></li>
              <li><b>Worlds and IP</b><span>Stories the house owns, from Solstalgia Mall to the merch around it.</span></li>
              <li><b>Brand production</b><span>Campaigns, stills and social for Toronto brands. Runner's Club is the long repeat client.</span></li>
            </ul>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="tl-lede">{TIMELINE_INTRO}</p>
          </Reveal>
        </header>
        <div className="tl-rule" aria-hidden="true" />

        <nav className="tl-rail" aria-label="Timeline">
          <span className="tl-rail-line" aria-hidden="true">
            <RailFill progress={progress} />
          </span>
          {ERAS.map((era) => (
            <a
              key={era.id}
              href={`#${era.id}`}
              aria-current={active === era.id ? "true" : undefined}
              onClick={() => setActive(era.id)}
            >
              <span className="tl-tick" aria-hidden="true" />
              <span>{era.years}</span>
            </a>
          ))}
          <a href="#podcast" aria-current={active === "podcast" ? "true" : undefined} onClick={() => setActive("podcast")}>
            <span className="tl-tick" aria-hidden="true" />
            <span>Podcast</span>
          </a>
        </nav>

        <div className="tl-story" ref={storyRef}>
          <TimelineSpine progress={progress} />
          <div className="tl-column">
            {ERAS.map((era) => (
              <section className={`tl-era${active === era.id ? " is-on" : ""}`} id={era.id} key={era.id} data-tl-era={era.id} aria-labelledby={`${era.id}-title`}>
                <span className={`tl-node${active === era.id ? " is-on" : ""}`} aria-hidden="true" />
                <Reveal>
                  <p className="tl-code">{era.code}</p>
                </Reveal>
                <Drift className="tl-era-head" range={16}>
                  <Reveal>
                    <p className="tl-years">{era.years}</p>
                  </Reveal>
                  <Reveal delay={0.06}>
                    <h2 id={`${era.id}-title`}>{era.title}</h2>
                  </Reveal>
                </Drift>
                <Reveal delay={0.1}>
                  <p className="tl-copy">{era.copy}</p>
                </Reveal>
                <Drift range={28}>
                  <Strip media={era.media} label={`${era.code} pictures`} />
                </Drift>
                <div className="tl-entries">
                  {era.entries.map((entry) => (
                    <article className="tl-entry" id={entry.id} key={entry.id}>
                      <Reveal>
                        <p className="tl-year">{entry.year}</p>
                      </Reveal>
                      <Reveal delay={0.05}>
                        <h3>{entry.title}</h3>
                      </Reveal>
                      <Reveal delay={0.1}>
                        <p className="tl-copy">{entry.copy}</p>
                      </Reveal>
                      {entry.meta && (
                        <Reveal delay={0.12}>
                          <p className="tl-meta">{entry.meta}</p>
                        </Reveal>
                      )}
                      {!!entry.links?.length && (
                        <Reveal delay={0.14}>
                          <p className="tl-links">
                            {entry.links.map((link) => (
                              <a
                                key={link.href}
                                href={link.href}
                                {...(link.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                              >
                                {link.label}
                              </a>
                            ))}
                          </p>
                        </Reveal>
                      )}
                      {!!entry.media.length && (
                        <Drift range={26}>
                          <Strip media={entry.media} label={entry.title} />
                        </Drift>
                      )}
                    </article>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <section className={`tl-podcast${active === "podcast" ? " is-on" : ""}`} id="podcast" data-tl-era="podcast" aria-label="The Rhoze Podcast">
            <span className={`tl-node${active === "podcast" ? " is-on" : ""}`} aria-hidden="true" />
            <PodcastBoard embedded />
          </section>
        </div>

        <footer className="tl-close">
          <Reveal>
            <p className="tl-kicker">The next chapter</p>
          </Reveal>
          <Reveal delay={0.06}>
            <p className="tl-close-line">Bring the idea. We take it from the first conversation to the day it goes out.</p>
          </Reveal>
          <Reveal delay={0.12}>
            <a className="rz-pill" href="/start">Start a project</a>
          </Reveal>
        </footer>
      </article>
    </Shell>
  );
}
