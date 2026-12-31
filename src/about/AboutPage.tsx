import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { motion, useScroll, type MotionValue } from "framer-motion";
import { Shell } from "@/create/shared";
import { PODCAST } from "@/podcast/catalog";
import { ChapterCarousel } from "./carousel";
import { RailFill, Reveal, TimelineSpine } from "./motion";
import { AmbientLoop, OriginFilm, StageMedia, StillFigure } from "./players";
import {
  ERAS,
  INTRO_LINES,
  ORIGIN_FILM,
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
  // Chapter 01 is the loop alone. A second park still would show the same picture twice.
  if (era.id === "chapter-01") return [];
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

/** Scroll progress follows the page directly, so the rail does not lag behind the story. */
function useStoryProgress(target: RefObject<HTMLDivElement | null>) {
  const { scrollYProgress } = useScroll({
    target,
    offset: ["start 0.28", "end 0.72"],
  });
  return scrollYProgress;
}

/** Lift the year rail when the footer rises, so the last chapter never covers the footer words. */
function useRailClearance() {
  useEffect(() => {
    const rail = document.querySelector<HTMLElement>(".ab-page .tl-rail.ab-rail");
    const footer = document.querySelector<HTMLElement>(".rz-ft");
    if (!rail || !footer) return;
    const place = () => {
      const clear = () => {
        rail.classList.remove("is-shifted", "is-away");
        rail.style.removeProperty("--ab-rail-top");
      };
      if (document.documentElement.classList.contains("site-embedded")) {
        clear();
        return;
      }
      if (!window.matchMedia("(min-width: 1100px)").matches) {
        clear();
        return;
      }
      const nav = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ab-nav")) || 112;
      const gap = 16;
      // Height stays the same whether the rail is centered or lifted, so this measure does not jump.
      const height = rail.getBoundingClientRect().height;
      const footerTop = footer.getBoundingClientRect().top;
      const minTop = nav + 12;
      const centeredTop = (window.innerHeight - height) / 2;
      const maxTop = footerTop - height - gap;
      if (maxTop >= centeredTop - 0.5) {
        clear();
        return;
      }
      // No room left between the bar and the footer, so the rail steps aside.
      if (maxTop < minTop) {
        rail.classList.remove("is-shifted");
        rail.classList.add("is-away");
        rail.style.removeProperty("--ab-rail-top");
        return;
      }
      rail.classList.remove("is-away");
      rail.classList.add("is-shifted");
      rail.style.setProperty("--ab-rail-top", `${Math.round(maxTop)}px`);
    };
    place();
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
      rail.classList.remove("is-shifted", "is-away");
      rail.style.removeProperty("--ab-rail-top");
    };
  }, []);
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
  // Keep the fixed year rail off the footer once the close of the story is on screen.
  useRailClearance();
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
        {/* Quiet opening: short lines, then the origin film with its play control in view. */}
        <header className="ab-hero">
          <Reveal>
            <p className="tl-kicker">Toronto, 2016 to now</p>
          </Reveal>
          <Reveal>
            <h1 id="story-title">Ten years of making things together</h1>
          </Reveal>
          <Reveal>
            <div className="ab-hero-copy">
              {INTRO_LINES.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </Reveal>
          <Reveal>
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
                {/* Rail shows the year span, while the chapter mark stays in the story. */}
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
          <Reveal>
            <p className="tl-close-line">Bring the idea. We take it from the first conversation to the day it goes out.</p>
          </Reveal>
          <Reveal>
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
        {/* One line holds the chapter number and the years. The giant mark is gone so the title can lead. */}
        <p className="tl-code">{chapterLabel(era)}</p>
      </Reveal>
      <Reveal>
        <h2 id={`${era.id}-title`}>{era.title}</h2>
      </Reveal>
      <Reveal>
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
  const singleStill = extras.length === 1 && extras[0]?.kind === "still" ? extras[0] : null;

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
            <Reveal>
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
          </>
        ) : era.layout === "close" && era.stage.kind === "still" ? (
          <Reveal>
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
            <Reveal>
              <StageMedia media={era.stage} />
            </Reveal>
            {/* A single extra still fills the media column, so it matches the stage above it. */}
            {singleStill ? (
              <Reveal>
                <StillFigure item={singleStill} />
              </Reveal>
            ) : (
              <ChapterCarousel media={extras} label={`${era.title} pictures`} />
            )}
          </>
        )}
      </div>
    </section>
  );
}

/** One rail of every episode. Each card opens that episode's on-site player. */
function PodcastSection({ active }: { active: boolean }) {
  // Count comes from the catalog so the About copy cannot drift from the episode list.
  const episodeCount = PODCAST.episodes.length;
  const episodeCountWord = episodeCount === 20 ? "Twenty" : String(episodeCount);
  const [newestFirst, setNewestFirst] = useState(true);
  const trackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ active: false, startX: 0, startScroll: 0, moved: false, pointerId: -1 });
  const episodes = useMemo(() => {
    const list = [...PODCAST.episodes];
    // Newest first is the default, so the latest guest is the first card.
    return newestFirst ? list.reverse() : list;
  }, [newestFirst]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    // A sort change starts the rail over, so the first card is not left off-screen.
    track.scrollLeft = 0;
    // A card that is only partly in the rail keeps its thumbnail. Hide the name so it cannot clip mid-word.
    const mark = () => {
      const box = track.getBoundingClientRect();
      for (const slot of track.querySelectorAll<HTMLElement>(".ab-pod-slot")) {
        const rect = slot.getBoundingClientRect();
        const visible = Math.min(rect.right, box.right) - Math.max(rect.left, box.left);
        slot.classList.toggle("is-peek", visible < rect.width - 2);
      }
    };
    mark();
    track.addEventListener("scroll", mark, { passive: true });
    window.addEventListener("resize", mark);
    return () => {
      track.removeEventListener("scroll", mark);
      window.removeEventListener("resize", mark);
    };
  }, [newestFirst]);

  const move = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".ab-pod-card");
    const step = card ? card.getBoundingClientRect().width + 16 : track.clientWidth * 0.8;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: direction * step, behavior: reduce ? "auto" : "smooth" });
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
  };

  const snapToCard = (track: HTMLDivElement) => {
    const slots = [...track.querySelectorAll<HTMLElement>(".ab-pod-slot")];
    const left = track.scrollLeft;
    let best = 0;
    let bestDist = Infinity;
    for (const slot of slots) {
      const dist = Math.abs(slot.offsetLeft - track.offsetLeft - left);
      if (dist < bestDist) {
        bestDist = dist;
        best = slot.offsetLeft - track.offsetLeft;
      }
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: Math.max(0, best), behavior: reduce ? "auto" : "smooth" });
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    // Touch keeps native swipe. Mouse and pen drag the rail like a film strip.
    if (!track || event.pointerType === "touch" || event.button !== 0) return;
    // Do not capture yet. A plain press must still open the episode under the pointer.
    dragRef.current = { active: true, startX: event.clientX, startScroll: track.scrollLeft, moved: false, pointerId: event.pointerId };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    const drag = dragRef.current;
    if (!track || !drag.active) return;
    const delta = event.clientX - drag.startX;
    if (Math.abs(delta) > 6 && !drag.moved) {
      drag.moved = true;
      // Capture only after the hand has moved, so a click is not stolen from the card.
      track.classList.add("is-dragging");
      track.setPointerCapture(event.pointerId);
    }
    if (!drag.moved) return;
    // Snap stays off while the pointer is down, so the rail follows the hand.
    track.scrollLeft = drag.startScroll - delta;
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    const moved = dragRef.current.moved;
    dragRef.current.active = false;
    track?.classList.remove("is-dragging");
    if (track?.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId);
    if (track && moved) snapToCard(track);
  };

  return (
    <section className={`tl-podcast ab-podcast${active ? " is-on" : ""}`} id="podcast" data-tl-era="podcast" aria-labelledby="podcast-title">
      <span className={`tl-node${active ? " is-on" : ""}`} aria-hidden="true" />
      <Reveal>
        <p className="tl-kicker">The community, on mic</p>
      </Reveal>
      <Reveal>
        <h2 id="podcast-title">The Rhoze Podcast</h2>
      </Reveal>
      <Reveal>
        <p className="tl-copy">
          {episodeCountWord} conversations with Toronto artists, founders, and community builders.
        </p>
      </Reveal>
      <div className="ab-pod-toolbar">
        <div className="ab-pod-sort" role="group" aria-label="Episode order">
          <button type="button" className={newestFirst ? "is-on" : ""} aria-pressed={newestFirst} onClick={() => setNewestFirst(true)}>Newest first</button>
          <button type="button" className={!newestFirst ? "is-on" : ""} aria-pressed={!newestFirst} onClick={() => setNewestFirst(false)}>Oldest first</button>
        </div>
        <div className="ab-pod-arrows">
          <button type="button" className="ab-arrow" onClick={() => move(-1)} aria-label="Previous episodes">
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" className="ab-arrow" onClick={() => move(1)} aria-label="Next episodes">
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
      {/* One snap rail holds every episode. Cards open the matching player page. */}
      <div
        className="ab-pod-rail"
        ref={trackRef}
        role="list"
        aria-label="All podcast episodes"
        tabIndex={0}
        onKeyDown={onKey}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {episodes.map((episode, index) => {
          const prev = episodes[index - 1];
          const showSeason = !prev || prev.season !== episode.season;
          return (
            <div className="ab-pod-slot" key={episode.slug} role="listitem">
              {/* Empty season row keeps cards aligned when the label is only on the first card of a season. */}
              <p className="ab-pod-season">{showSeason ? `Season ${episode.season}` : ""}</p>
              <a
                className="ab-pod-card"
                href={`/podcast/${episode.slug}`}
                draggable={false}
                onDragStart={(event) => event.preventDefault()}
                onClick={(event) => {
                  // A drag ends on the card. Block that click so the rail does not open a player.
                  if (dragRef.current.moved) {
                    event.preventDefault();
                    dragRef.current.moved = false;
                  }
                }}
              >
                <img
                  src={episode.thumbnail}
                  alt=""
                  width={640}
                  height={360}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                />
                <span>Ep. {String(episode.number).padStart(2, "0")}</span>
                <b>{episode.guest}</b>
                <small>{episode.duration}</small>
              </a>
            </div>
          );
        })}
      </div>
    </section>
  );
}
