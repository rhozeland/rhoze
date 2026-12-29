import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useReducedMotion, useScroll, useSpring } from "framer-motion";
import { Shell } from "@/create/shared";
import { PODCAST } from "@/podcast/catalog";
import { ChapterCarousel } from "./carousel";
import { DepthFrame, RailFill, Reveal, TimelineSpine } from "./motion";
import { StageMedia } from "./players";
import { ERAS, PODCAST_FEATURED, TIMELINE_INTRO, type TlChapter, type TlMedia } from "./timeline";
import "./about.css";

/** Keep the chapter stage, and any still that repeats a loop, out of the carousel. */
function carouselMedia(era: TlChapter): TlMedia[] {
  const blocked = new Set<string>();
  blocked.add(era.stage.kind === "still" ? era.stage.src : era.stage.poster);
  for (const item of era.media) {
    if (item.kind === "loop") blocked.add(item.poster);
  }
  return era.media.filter((item) => {
    if (item.kind === "still") return !blocked.has(item.src);
    if (era.stage.kind !== "still" && era.stage.poster === item.poster) return false;
    return true;
  });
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
    if (!nodes.length) return;
    // The chapter under the reading line stays current until the next one arrives.
    const pick = () => {
      const line = window.innerHeight * 0.32;
      let current = nodes[0];
      for (const node of nodes) {
        if (node.getBoundingClientRect().top <= line) current = node;
      }
      if (current?.id) setActive(current.id);
    };
    pick();
    window.addEventListener("scroll", pick, { passive: true });
    window.addEventListener("resize", pick);
    return () => {
      window.removeEventListener("scroll", pick);
      window.removeEventListener("resize", pick);
    };
  }, [ids]);
  useEffect(() => {
    const link = document.querySelector<HTMLAnchorElement>('.tl-rail a[aria-current="true"]');
    const rail = link?.closest(".tl-rail");
    if (!link || !(rail instanceof HTMLElement)) return;
    // A vertical year rail must stay put. Horizontal scrolling is only for the narrow chip row.
    if (rail.scrollWidth <= rail.clientWidth + 4) return;
    const left = link.offsetLeft - (rail.clientWidth - link.clientWidth) / 2;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    rail.scrollTo({ left: Math.max(0, left), behavior: reduce ? "instant" : "smooth" });
  }, [active]);
  return [active, setActive] as const;
}

export default function AboutPage() {
  const storyRef = useRef<HTMLDivElement>(null);
  const progress = useStoryProgress(storyRef);
  // Podcast sits under the community chapter, so the rail follows that same order.
  const eraIds = useMemo(() => {
    const ids: string[] = [];
    for (const era of ERAS) {
      ids.push(era.id);
      if (era.id === "chapter-04") ids.push("podcast");
    }
    return ids;
  }, []);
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
      <article className="tl-page ab-page" data-tl-live="">
        <header className="tl-open">
          <Reveal>
            <p className="tl-kicker">Toronto, 2016 to now</p>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 id="story-title">About</h1>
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
          {ERAS.flatMap((era) => {
            const links = [
              <a
                key={era.id}
                href={`#${era.id}`}
                aria-current={active === era.id ? "true" : undefined}
                onClick={() => setActive(era.id)}
              >
                <span className="tl-tick" aria-hidden="true" />
                <span>
                  {era.code} {era.rail}
                </span>
              </a>,
            ];
            if (era.id === "chapter-04") {
              links.push(
                <a key="podcast" href="#podcast" aria-current={active === "podcast" ? "true" : undefined} onClick={() => setActive("podcast")}>
                  <span className="tl-tick" aria-hidden="true" />
                  <span>Podcast</span>
                </a>,
              );
            }
            return links;
          })}
        </nav>

        <div className="tl-story" ref={storyRef}>
          <TimelineSpine progress={progress} />
          <div className="tl-column">
            {ERAS.map((era) => (
              <div key={era.id}>
                <section
                  className={`tl-era ab-chapter${active === era.id ? " is-on" : ""}`}
                  id={era.id}
                  data-tl-era={era.id}
                  aria-labelledby={`${era.id}-title`}
                >
                  <span className={`tl-node${active === era.id ? " is-on" : ""}`} aria-hidden="true" />
                  <div className="ab-chapter-grid">
                    <div className="ab-chapter-copy">
                      <Reveal>
                        <p className="tl-code">{era.code}</p>
                      </Reveal>
                      <Reveal delay={0.04}>
                        <p className="tl-years">{era.years}</p>
                      </Reveal>
                      <Reveal delay={0.08}>
                        <h2 id={`${era.id}-title`}>{era.title}</h2>
                      </Reveal>
                      <Reveal delay={0.12}>
                        <p className="tl-copy">{era.copy}</p>
                      </Reveal>
                    </div>
                    <div className="ab-chapter-media">
                      <Reveal delay={0.08}>
                        {era.stage.kind === "still" ? (
                          <figure className={`ab-stage${era.stage.fit === "contain" ? " is-art" : ""}`}>
                            <DepthFrame className="ab-stage-frame">
                              <img
                                src={era.stage.src}
                                alt={era.stage.alt}
                                width={era.stage.width}
                                height={era.stage.height}
                                loading="lazy"
                                decoding="async"
                              />
                            </DepthFrame>
                            <figcaption>{era.stage.caption}</figcaption>
                          </figure>
                        ) : (
                          <StageMedia media={era.stage} />
                        )}
                      </Reveal>
                      <ChapterCarousel media={carouselMedia(era)} label={`${era.title} pictures`} />
                    </div>
                  </div>
                </section>
                {era.id === "chapter-04" && <PodcastSection active={active === "podcast"} />}
              </div>
            ))}
          </div>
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

/** Compact show section. /podcast lands here, and every episode stays one click away. */
function PodcastSection({ active }: { active: boolean }) {
  return (
    <section className={`tl-podcast ab-podcast${active ? " is-on" : ""}`} id="podcast" data-tl-era="podcast" aria-labelledby="podcast-title">
      <span className={`tl-node${active ? " is-on" : ""}`} aria-hidden="true" />
      <Reveal>
        <p className="tl-kicker">The community, on mic</p>
      </Reveal>
      <Reveal delay={0.04}>
        <h2 id="podcast-title">The Rhoze Podcast</h2>
      </Reveal>
      <Reveal delay={0.08}>
        <p className="tl-copy">
          Launched May 17, 2026 by Michael Lé and Vanshika Khanna. Nineteen episodes give Toronto artists, founders, and community builders an open table to talk about the work.
        </p>
      </Reveal>
      <div className="ab-pod-featured">
        {PODCAST_FEATURED.map((episode) => (
          <a className="ab-pod-card" key={episode.slug} href={`/podcast/${episode.slug}`}>
            <img
              src={episode.src}
              alt={episode.alt}
              width={episode.width}
              height={episode.height}
              loading="lazy"
              decoding="async"
            />
            <span>{episode.caption}</span>
          </a>
        ))}
      </div>
      <div className="ab-pod-all">
        <h3>Every episode</h3>
        <ol>
          {PODCAST.episodes.map((episode) => (
            <li key={episode.slug}>
              <a href={`/podcast/${episode.slug}`}>
                <span>Ep. {String(episode.number).padStart(2, "0")}</span>
                <b>{episode.title}</b>
                <small>{episode.guest}</small>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
