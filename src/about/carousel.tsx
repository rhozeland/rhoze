import { useRef, type KeyboardEvent } from "react";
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
        {media.map((item) => (
          <article
            className={`ab-card${item.kind === "still" && item.fit === "contain" ? " is-art" : ""}`}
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
                  loading="lazy"
                  decoding="async"
                />
              )}
            </div>
            {/* Captions sit under the picture so they never cover the artwork. */}
            <p className="ab-caption">{item.caption}</p>
          </article>
        ))}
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
