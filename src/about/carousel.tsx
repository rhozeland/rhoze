import { useEffect, useRef, type KeyboardEvent } from "react";
import { AmbientLoop } from "./players";
import type { TlMedia } from "./timeline";

/** Horizontal snap track for a chapter's stills and loops, with keys and round arrow buttons. */
export function ChapterCarousel({ media, label }: { media: TlMedia[]; label: string }) {
  const trackRef = useRef<HTMLDivElement>(null);

  const move = (direction: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".ab-card");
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

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const cards = [...track.querySelectorAll<HTMLElement>(".ab-card")];
    // Hide captions on cards that are only peeking in, without removing the image peek.
    const mark = () => {
      const box = track.getBoundingClientRect();
      for (const card of cards) {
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
  }, [media]);

  if (!media.length) return null;
  const many = media.length > 1;

  return (
    <div className="ab-carousel">
      <div
        className="tl-strip ab-track"
        ref={trackRef}
        role="list"
        aria-label={label}
        tabIndex={0}
        onKeyDown={onKey}
      >
        {media.map((item) => {
          const wide = item.kind === "still" && item.width > item.height;
          const art = item.kind === "still" && item.fit === "contain";
          return (
            <article
              className={`ab-card${art ? " is-art" : ""}${wide ? " is-wide" : ""}`}
              role="listitem"
              key={`${item.kind}-${item.kind === "still" ? item.src : item.poster}-${item.caption}`}
            >
              <div className="tl-frame ab-frame">
                {item.kind === "loop" ? (
                  <AmbientLoop item={item} />
                ) : (
                  <img
                    src={item.kind === "still" ? item.src : item.poster}
                    alt={item.alt}
                    width={item.width}
                    height={item.height}
                    // Load with the chapter, so the picture is there instead of an empty dark frame.
                    loading="eager"
                    decoding="async"
                  />
                )}
              </div>
              {/* Captions sit under the picture so they never cover the artwork. */}
              <p className="ab-caption">{item.caption}</p>
            </article>
          );
        })}
      </div>
      {many && (
        <div className="ab-carousel-nav">
          <button type="button" className="ab-arrow" onClick={() => move(-1)} aria-label={`Previous pictures for ${label}`}>
            <span aria-hidden="true">←</span>
          </button>
          <button type="button" className="ab-arrow" onClick={() => move(1)} aria-label={`Next pictures for ${label}`}>
            <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </div>
  );
}
