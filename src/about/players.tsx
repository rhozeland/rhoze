import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import type { TlFilm, TlLoop, TlMedia, TlStill } from "./timeline";

/** Play a muted loop only while it is on screen, and keep the poster up until frames actually move. */
export function AmbientLoop({ item, className = "" }: { item: TlLoop; className?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const [live, setLive] = useState(false);
  const [manual, setManual] = useState(false);
  const showVideo = !reduce || manual;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !showVideo) return;
    const showLive = () => {
      // Runner's Club opens on a black frame, so the poster stays until the picture is real.
      if (item.holdPoster && video.currentTime < 0.28) {
        setLive(false);
        return;
      }
      setLive(true);
    };
    const onTime = () => showLive();
    video.addEventListener("playing", showLive);
    video.addEventListener("timeupdate", onTime);
    if (reduce && !manual) {
      video.pause();
      setLive(false);
      return () => {
        video.removeEventListener("playing", showLive);
        video.removeEventListener("timeupdate", onTime);
      };
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
          video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      },
      { threshold: [0, 0.35, 0.6] },
    );
    observer.observe(video);
    if (manual) video.play().catch(() => undefined);
    return () => {
      observer.disconnect();
      video.removeEventListener("playing", showLive);
      video.removeEventListener("timeupdate", onTime);
    };
  }, [item.holdPoster, manual, reduce, showVideo]);

  return (
    <div className={`ab-loop${live ? " is-live" : ""}${item.cropFilm ? " is-crop" : ""} ${className}`.trim()}>
      <img src={item.poster} alt={item.alt} width={item.width} height={item.height} decoding="async" />
      {showVideo && (
        <video
          ref={videoRef}
          muted
          loop
          playsInline
          preload="none"
          poster={item.poster}
          aria-hidden="true"
          tabIndex={-1}
        >
          {/* MP4 first so Chrome and Safari both get the hosted file without an extra player. */}
          <source src={item.src} type="video/mp4" />
          <source src={item.hls} type="application/vnd.apple.mpegurl" />
        </video>
      )}
      {reduce && !manual && (
        <button type="button" className="ab-loop-play" onClick={() => setManual(true)}>
          Play
        </button>
      )}
    </div>
  );
}

/** Inline origin film. A large play control starts it, then native controls take over. */
export function OriginFilm({ film, featured = false }: { film: TlFilm; featured?: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  const play = () => {
    const video = videoRef.current;
    if (!video) return;
    setStarted(true);
    video.play().catch(() => undefined);
  };

  return (
    <figure className={`ab-film${featured ? " is-hero" : ""}${started ? " is-started" : ""}`}>
      <div className="ab-film-frame">
        <video
          ref={videoRef}
          controls={started}
          playsInline
          preload="metadata"
          poster={film.poster}
          width={film.width}
          height={film.height}
          aria-label={film.caption}
          onPlay={() => setStarted(true)}
        >
          <source src={film.src} type="video/mp4" />
          <source src={film.hls} type="application/vnd.apple.mpegurl" />
        </video>
        {!started && (
          <button type="button" className="ab-film-play" onClick={play}>
            <span className="ab-film-play-mark" aria-hidden="true" />
            Play the film
          </button>
        )}
      </div>
      <figcaption>{film.caption}</figcaption>
    </figure>
  );
}

export function StillFigure({ item, eager = false }: { item: TlStill; eager?: boolean }) {
  return (
    <figure className={`ab-still${item.fit === "contain" ? " is-art" : ""}`}>
      <img
        src={item.src}
        alt={item.alt}
        width={item.width}
        height={item.height}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
      />
      <figcaption>{item.caption}</figcaption>
    </figure>
  );
}

export function StageMedia({ media }: { media: TlMedia }) {
  if (media.kind === "film") return <OriginFilm film={media} />;
  if (media.kind === "loop") {
    return (
      <figure className="ab-stage-loop">
        <AmbientLoop item={media} />
        <figcaption>{media.caption}</figcaption>
      </figure>
    );
  }
  return <StillFigure item={media} eager />;
}
