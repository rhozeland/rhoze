import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { motion, useReducedMotion, useScroll, useSpring, type MotionValue } from "framer-motion";
import { Shell } from "@/create/shared";
import { PODCAST } from "@/podcast/catalog";
import { ChapterCarousel } from "./carousel";
import { DepthFrame, Drift, RailFill, Reveal, TimelineSpine } from "./motion";
import { AmbientLoop, OriginFilm, StageMedia } from "./players";
import {
  ERAS,
  INTRO_LINES,
  ORIGIN_FILM,
  PODCAST_FEATURED,
  type TlChapter,
  type TlMedia,
  type TlStill,
} from "./timeline";
import "./about.css";

/** Keep the chapter stage, and any still that repeats a loop, out of the carousel. */
function carouselMedia(era: TlChapter): TlMedia[] {
  // Album chapters show every cover in the carousel, so the stage is not repeated above it.
  if (era.layout === "albums") return era.media;
  const blocked = new Set<string>();
  blocked.add(era.stage.kind === "still" ? era.stage.src : era.stage.poster);
  for (const item of era.media) {
    if (item.kind === "loop") blocked.add(item.poster);
  }
  if (era.layout === "layers") {
    // The room is the stage. The album and cassette are the layered pair below it.
    blocked.add("/about/ch03-julz-1998-cassette.webp");
    blocked.add("/about/ch03-julz-1998.webp");
    blocked.add("/about/ch03-first-home-college.webp");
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
  return [active, setActive] as const;
}

function PhoneFill({ progress }: { progress: MotionValue<number> }) {
  return <motion.span className="ab-progress-fill" style={{ scaleX: progress, transformOrigin: "left center" }} />;
}

function stillBySrc(era: TlChapter, src: string): TlStill | undefined {
  const hit = era.media.find((item) => item.kind === "still" && item.src === src);
  return hit?.kind === "still" ? hit : undefined;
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
  const activeEra = ERAS.find((era) => era.id === active);
  const progressLabel = active === "podcast" ? "Podcast" : activeEra ? `${activeEra.code} ${activeEra.rail}` : "Story";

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
        {/* Cinematic opening: large type, three short lines, then the origin film. */}
        <header className="ab-hero">
          <Reveal>
            <p className="tl-kicker">Toronto, 2016 to now</p>
          </Reveal>
          <Reveal delay={0.05}>
            <h1 id="story-title">Ten years of making things together</h1>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="ab-hero-copy">
              {INTRO_LINES.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </Reveal>
          <Reveal delay={0.14}>
            <OriginFilm film={ORIGIN_FILM} featured />
          </Reveal>
        </header>

        {/* Phone: one compact progress line. Desktop uses the year rail instead. */}
        <div className="ab-progress" aria-hidden="true">
          <PhoneFill progress={progress} />
          <b>{progressLabel}</b>
        </div>

        <nav className="tl-rail ab-rail" aria-label="Timeline">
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
                <span className="ab-rail-year">{era.yearMark}</span>
                <span className="ab-rail-name">{era.rail}</span>
              </a>,
            ];
            if (era.id === "chapter-04") {
              links.push(
                <a key="podcast" href="#podcast" aria-current={active === "podcast" ? "true" : undefined} onClick={() => setActive("podcast")}>
                  <span className="ab-rail-year">Show</span>
                  <span className="ab-rail-name">Podcast</span>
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
                <ChapterBlock era={era} active={active === era.id} />
                {era.id === "chapter-04" && <PodcastSection active={active === "podcast"} />}
              </div>
            ))}
          </div>
        </div>

        <footer className="tl-close ab-close">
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

function ChapterCopy({ era }: { era: TlChapter }) {
  return (
    <div className="ab-chapter-copy">
      <Reveal>
        <p className="ab-yearmark" aria-hidden="true">{era.yearMark}</p>
      </Reveal>
      <Reveal delay={0.04}>
        <p className="tl-code">{era.code}</p>
      </Reveal>
      <Reveal delay={0.06}>
        <p className="tl-years">{era.years}</p>
      </Reveal>
      <Reveal delay={0.08}>
        <h2 id={`${era.id}-title`}>{era.title}</h2>
      </Reveal>
      <Reveal delay={0.12}>
        <p className="tl-copy">{era.copy}</p>
      </Reveal>
    </div>
  );
}

function ChapterBlock({ era, active }: { era: TlChapter; active: boolean }) {
  const extras = carouselMedia(era);
  // Chapter 03 layers the release art. The College St. room stays only on the stage above.
  const album = stillBySrc(era, "/about/ch03-julz-1998.webp");
  const cassette = stillBySrc(era, "/about/ch03-julz-1998-cassette.webp");

  return (
    <section
      className={`tl-era ab-chapter is-${era.layout}${active ? " is-on" : ""}`}
      id={era.id}
      data-tl-era={era.id}
      aria-labelledby={`${era.id}-title`}
    >
      <span className={`tl-node${active ? " is-on" : ""}`} aria-hidden="true" />
      <ChapterCopy era={era} />

      {era.layout === "albums" ? (
        <ChapterCarousel media={extras} label={`${era.title} pictures`} />
      ) : era.layout === "layers" ? (
        <>
          <Reveal delay={0.08}>
            {era.stage.kind === "loop" ? (
              <figure className="ab-stage-loop ab-bleed-media">
                <AmbientLoop item={era.stage} />
                <figcaption>{era.stage.caption}</figcaption>
              </figure>
            ) : (
              <StageMedia media={era.stage} />
            )}
          </Reveal>
          {album && cassette && (
            <div className="ab-layers">
              <Drift className="ab-layer ab-layer-back is-art" range={14}>
                <img src={album.src} alt={album.alt} width={album.width} height={album.height} loading="lazy" decoding="async" />
              </Drift>
              <Drift className="ab-layer ab-layer-front" range={26}>
                <img src={cassette.src} alt={cassette.alt} width={cassette.width} height={cassette.height} loading="lazy" decoding="async" />
              </Drift>
            </div>
          )}
          <ChapterCarousel media={extras} label={`${era.title} pictures`} />
        </>
      ) : era.layout === "close" && era.stage.kind === "still" ? (
        <Reveal delay={0.08}>
          <figure className="ab-stage ab-close-still">
            <DepthFrame className="ab-stage-frame">
              <img
                src={era.stage.src}
                alt={era.stage.alt}
                width={era.stage.width}
                height={era.stage.height}
                loading="eager"
                decoding="async"
              />
            </DepthFrame>
            <figcaption>{era.stage.caption}</figcaption>
          </figure>
        </Reveal>
      ) : (
        <>
          <Reveal delay={0.08}>
            <div className={era.layout === "bleed" || era.layout === "night" || era.layout === "worlds" || era.layout === "ink" ? "ab-bleed-media" : undefined}>
              <StageMedia media={era.stage} />
            </div>
          </Reveal>
          <ChapterCarousel media={extras} label={`${era.title} pictures`} />
        </>
      )}
    </section>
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
          Launched May 17, 2026 by Michael Lé and Vanshika Khanna. Nineteen episodes give Toronto artists, founders, and community builders an open table.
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
