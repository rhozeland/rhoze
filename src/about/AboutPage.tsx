import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { motion, useReducedMotion, useScroll, useSpring, type MotionValue } from "framer-motion";
import { Shell } from "@/create/shared";
import { PODCAST } from "@/podcast/catalog";
import { ChapterCarousel } from "./carousel";
import { RailFill, Reveal, TimelineSpine } from "./motion";
import { AmbientLoop, OriginFilm, StageMedia } from "./players";
import {
  ERAS,
  INTRO_LINES,
  ORIGIN_FILM,
  PODCAST_FEATURED,
  chapterLabel,
  type TlChapter,
  type TlMedia,
  type TlStill,
} from "./timeline";
import "./about.css";

/** Keep the chapter stage, and any still that repeats a loop, out of the carousel. */
function carouselMedia(era: TlChapter): TlMedia[] {
  // Album chapters show every cover in the carousel, so the stage is not repeated above it.
  if (era.layout === "albums") return era.media;
  // Chapter 01 keeps the park still in the carousel only. The loop poster is the sidewalk crew.
  if (era.id === "chapter-01") {
    return era.media.filter((item) => item.kind === "still" && item.src.includes("park-friends"));
  }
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
  const progressSlotRef = useRef<HTMLDivElement>(null);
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
  const progressLabel = active === "podcast"
    ? "The Rhoze Podcast"
    : activeEra
      ? chapterLabel(activeEra)
      : "Story";

  useEffect(() => {
    const slot = progressSlotRef.current;
    if (!slot) return;
    // Pin the phone indicator once its slot reaches the pill, so chapter landings sit flush under the nav.
    const pin = () => {
      const nav = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ab-nav")) || 68;
      // Chapter 01 lands with the slot below the pill. Pin then, so that landing is flush too.
      const pinned = window.matchMedia("(max-width: 1099px)").matches && slot.getBoundingClientRect().top <= nav + 48.5;
      slot.classList.toggle("is-pinned", pinned);
      document.documentElement.classList.toggle("ab-progress-pinned", pinned);
    };
    pin();
    window.addEventListener("scroll", pin, { passive: true });
    window.addEventListener("resize", pin);
    return () => {
      window.removeEventListener("scroll", pin);
      window.removeEventListener("resize", pin);
      document.documentElement.classList.remove("ab-progress-pinned");
    };
  }, []);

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
      <article className="tl-page ab-page" data-tl-live="" data-ink={active === "chapter-05" ? "true" : undefined}>
        {/* Cinematic opening: wide headline, short lines, then the origin film with its play control in view. */}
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

        {/* Phone slot keeps the indicator height in the page after the bar is pinned to the screen. */}
        <div className="ab-progress-slot" ref={progressSlotRef}>
          {/* Pin the bar to the viewport. The page frame clips sticky, which left a gap under the nav. */}
          <div className="ab-progress" aria-hidden="true">
            {/* One track holds the yellow fill, so the phone indicator reads as a single bar. */}
            <span className="ab-progress-track">
              <PhoneFill progress={progress} />
            </span>
            <b>{progressLabel}</b>
          </div>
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
                {/* Rail shows the year span, while the giant mark is the chapter number. */}
                <span className="ab-rail-year">{chapterLabel(era)}</span>
                <span className="ab-rail-name">{era.rail}</span>
              </a>,
            ];
            if (era.id === "chapter-04") {
              // Nested under Community so the show does not read as an eighth chapter.
              links.push(
                <a
                  key="podcast"
                  className="ab-rail-nested"
                  href="#podcast"
                  aria-current={active === "podcast" ? "true" : undefined}
                  onClick={() => setActive("podcast")}
                >
                  <span className="ab-rail-name">The Rhoze Podcast</span>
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
        {/* Chapter number is the large mark, so neighbouring chapters never share a year. */}
        <p className="ab-yearmark" aria-hidden="true">{era.yearMark}</p>
      </Reveal>
      <Reveal delay={0.04}>
        {/* One line holds the chapter number and the years, beside the large chapter mark. */}
        <p className="tl-code">{chapterLabel(era)}</p>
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
      className={`tl-era ab-chapter is-${era.layout}${era.flip ? " is-flip" : ""}${active ? " is-on" : ""}`}
      id={era.id}
      data-tl-era={era.id}
      aria-labelledby={`${era.id}-title`}
    >
      <span className={`tl-node${active ? " is-on" : ""}`} aria-hidden="true" />
      <ChapterCopy era={era} />

      <div className="ab-chapter-media">
        {era.layout === "albums" ? (
          <ChapterCarousel media={extras} label={`${era.title} pictures`} />
        ) : era.layout === "layers" ? (
          <>
            <Reveal delay={0.08}>
              {era.stage.kind === "loop" ? (
                <figure className="ab-stage-loop">
                  <AmbientLoop item={era.stage} />
                  <figcaption>{era.stage.caption}</figcaption>
                </figure>
              ) : (
                <StageMedia media={era.stage} />
              )}
            </Reveal>
            {album && cassette && (
              <div className="ab-layers">
                <figure className="ab-layer ab-layer-back is-art">
                  {/* Keep the pair still so the album and cassette share one bottom edge. */}
                  <img src={album.src} alt={album.alt} width={album.width} height={album.height} loading="lazy" decoding="async" />
                  <figcaption>{album.caption}</figcaption>
                </figure>
                <figure className="ab-layer ab-layer-front">
                  <img src={cassette.src} alt={cassette.alt} width={cassette.width} height={cassette.height} loading="lazy" decoding="async" />
                  <figcaption>{cassette.caption}</figcaption>
                </figure>
              </div>
            )}
            <ChapterCarousel media={extras} label={`${era.title} pictures`} />
          </>
        ) : era.layout === "close" && era.stage.kind === "still" ? (
          <Reveal delay={0.08}>
            {/* Closing photo fills the media column, with no heavy shadow. */}
            <figure className="ab-stage ab-close-still">
              <img
                src={era.stage.src}
                alt={era.stage.alt}
                width={era.stage.width}
                height={era.stage.height}
                loading="eager"
                decoding="async"
              />
              <figcaption>{era.stage.caption}</figcaption>
            </figure>
          </Reveal>
        ) : (
          <>
            <Reveal delay={0.08}>
              <StageMedia media={era.stage} />
            </Reveal>
            <ChapterCarousel media={extras} label={`${era.title} pictures`} />
          </>
        )}
      </div>
    </section>
  );
}

/** Compact show section. /podcast lands here, and every episode stays one click away. */
function PodcastSection({ active }: { active: boolean }) {
  // Count comes from the catalog so the About copy cannot drift from the episode list.
  const episodeCount = PODCAST.episodes.length;
  const episodeCountWord = episodeCount === 20 ? "Twenty" : String(episodeCount);
  const stripRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const track = stripRef.current;
    if (!track) return;
    // Hide a peeking card caption until that episode snaps into the strip.
    const mark = () => {
      const box = track.getBoundingClientRect();
      for (const card of track.querySelectorAll<HTMLElement>(".ab-pod-card")) {
        const rect = card.getBoundingClientRect();
        const visible = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
        card.classList.toggle("is-peek", visible < rect.width * 0.86);
      }
    };
    mark();
    track.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("resize", mark);
    return () => {
      track.removeEventListener("scroll", mark);
      window.removeEventListener("resize", mark);
    };
  }, []);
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
          Launched May 17, 2026 by Michael Lé and Vanshika Khanna. {episodeCountWord} episodes give Toronto artists, founders, and community builders an open table.
        </p>
      </Reveal>
      {/* Featured cards open the on-site episode player, same as the full list below. */}
      <div className="ab-pod-featured" ref={stripRef}>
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
      {/* Collapsed so former-team episodes stay out of the default view, and every episode remains reachable. */}
      <details className="ab-pod-all">
        <summary>All {episodeCount} episodes</summary>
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
      </details>
    </section>
  );
}
