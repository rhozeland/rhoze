import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import type { TlFilm, TlLoop, TlMedia, TlStill } from "./timeline";

/**
 * Bunny blocks unknown page origins, so hosted media is requested with no referrer.
 * React's video prop types do not list `referrerpolicy`, so it is spread in as a plain DOM attribute.
 */
const NO_REFERRER = { referrerPolicy: "no-referrer" };

/** Bunny blocks unknown page origins, so the hosted file is requested with no referrer. */
function useHostedSrc(mp4: string, hls: string) {
  const [src, setSrc] = useState(mp4);
  const onError = () => {
    setSrc((current) => (current === hls ? current : hls));
  };
  return { src, onError };
}

/** Play a muted loop only while it is on screen, and keep the poster up until frames actually move. */
export function AmbientLoop({ item, className = "" }: { item: TlLoop; className?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const [live, setLive] = useState(false);
  const [manual, setManual] = useState(false);
  const hosted = useHostedSrc(item.src, item.hls);
  const showVideo = !reduce || manual;

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !showVideo) return;
    const showLive = () => {
      // Keep the poster up until a real frame is moving, so a black opening never covers the still.
      const readyAt = item.holdPoster ? 0.28 : 0.08;
      if (video.readyState < 2 || video.currentTime < readyAt) {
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
          src={hosted.src}
          muted
          loop
          playsInline
          preload="none"
          poster={item.poster}
          {...NO_REFERRER}
          aria-hidden="true"
          tabIndex={-1}
          onError={hosted.onError}
        />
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
  const hosted = useHostedSrc(film.src, film.hls);

  // Start playback in the same turn the video mounts, so the click still counts as a user gesture.
  useLayoutEffect(() => {
    if (!started) return;
    videoRef.current?.play().catch(() => undefined);
  }, [started, hosted.src]);

  return (
    <figure className={`ab-film${featured ? " is-hero" : ""}${started ? " is-started" : ""}`}>
      <div className="ab-film-frame">
        {started ? (
          <video
            ref={videoRef}
            src={hosted.src}
            controls
            playsInline
            preload="metadata"
            poster={film.poster}
            width={film.width}
            height={film.height}
            {...NO_REFERRER}
            aria-label={film.caption}
            onError={hosted.onError}
          />
        ) : (
          // A still poster stays in the frame. A mounted video can paint its layer over the chapter photo while the page scrolls.
          <img
            className="ab-film-poster"
            src={film.poster}
            alt={film.alt}
            width={film.width}
            height={film.height}
            decoding="async"
          />
        )}
        {!started && (
          // Yellow play control is the one accent on the opening film.
          <button type="button" className="ab-film-play" onClick={() => setStarted(true)}>
            <span className="ab-film-play-mark" aria-hidden="true" />
            <span className="ab-film-play-label">Play the film</span>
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

/** Closing 2026 montage. Poster stays up until the frame is on screen, and reduced motion never autoplays. The v2 files are the recut. */
export function TodayMontage({ item }: { item: TlLoop }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const reduce = useReducedMotion();
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || reduce) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        // Load the file only when the close frame is near the screen, so About stays light.
        if (entry.isIntersecting) setArmed(true);
        const video = videoRef.current;
        if (!video) return;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
          video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      },
      { threshold: [0, 0.35, 0.6], rootMargin: "160px 0px" },
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, [reduce]);

  useEffect(() => {
    const video = videoRef.current;
    const frame = frameRef.current;
    if (!video || !frame || reduce || !armed) return;
    const rect = frame.getBoundingClientRect();
    const visible = rect.bottom > 0 && rect.top < window.innerHeight;
    if (visible) video.play().catch(() => undefined);
  }, [armed, reduce]);

  return (
    <figure className="ab-stage ab-close-still">
      <div className="ab-close-frame" ref={frameRef}>
        {/* Reduced motion, and the wait before the frame is near, both keep the still poster. */}
        {(reduce || !armed) && (
          <img src={item.poster} alt={item.alt} width={item.width} height={item.height} decoding="async" />
        )}
        {!reduce && armed && (
          <video
            ref={videoRef}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            poster={item.poster}
            width={item.width}
            height={item.height}
            aria-label={item.alt}
          >
            {item.src720 ? <source src={item.src720} type="video/mp4" media="(max-width: 767px)" /> : null}
            {item.webm ? <source src={item.webm} type="video/webm" /> : null}
            <source src={item.src} type="video/mp4" />
          </video>
        )}
      </div>
      <figcaption>{item.caption}</figcaption>
    </figure>
  );
}
