import { useEffect, useRef, useState } from "react";
import { isTouchPlay, playHint, playSrc, PLAY_ORIGIN } from "./play-url";
import "./play.css";

type Gate = "idle" | "loading" | "ready" | "failed";

const LOAD_MS = 14000;
// Live tour of the new rooms. If either file fails, the lobby still is the fallback.
const TOUR_SRC = "https://rhozeland-play.b-cdn.net/media/tour.mp4";
const TOUR_POSTER = "https://rhozeland-play.b-cdn.net/media/tour-poster.jpg";
const LOBBY_STILL = "/play/lobby.webp";
const LOBBY_STILL_M = "/play/lobby-m.webp";

/** Full-viewport Play page. The game iframe stays unloaded until the visitor taps. */
export default function PlayPage() {
  const [intro, setIntro] = useState<boolean | null>(null);
  const [gate, setGate] = useState<Gate>("idle");
  const [hintOpen, setHintOpen] = useState(true);
  const [touch, setTouch] = useState(() => isTouchPlay());
  // Start on the tour. A missing file flips these off and the lobby still takes over.
  const [tourOk, setTourOk] = useState(true);
  const [posterOk, setPosterOk] = useState(true);
  const loadTimer = useRef<number>(0);
  const playing = intro !== null;
  const hint = playHint(touch);
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    document.title = "Walk the house | Rhozeland";
    document.documentElement.classList.add("rz-play-page");
    document.body.classList.add("rz-play-page");
    // Read the pointer once on mount, then follow later changes such as a paired mouse.
    const sync = () => setTouch(isTouchPlay());
    sync();
    const coarse = window.matchMedia?.("(pointer: coarse)");
    coarse?.addEventListener?.("change", sync);
    return () => {
      document.documentElement.classList.remove("rz-play-page");
      document.body.classList.remove("rz-play-page");
      coarse?.removeEventListener?.("change", sync);
    };
  }, []);

  useEffect(() => {
    // Lock the page so iPhone Safari never rubber-bands the play view.
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
    };
  }, []);

  const start = (withIntro: boolean) => {
    setIntro(withIntro);
    setGate("loading");
    window.clearTimeout(loadTimer.current);
    // Cross-origin frames rarely fire onError, so a quiet timeout is the fallback.
    loadTimer.current = window.setTimeout(() => {
      setGate((current) => (current === "loading" ? "failed" : current));
    }, LOAD_MS);
  };

  const onFrameLoad = () => {
    window.clearTimeout(loadTimer.current);
    setGate("ready");
  };

  const src = intro === null ? "" : playSrc(intro);
  const still = posterOk ? TOUR_POSTER : LOBBY_STILL;

  return (
    <div className={`rz-play${playing ? " is-playing" : ""}`}>
      {/* Site nav stays off this page. The game draws its own top UI. */}
      <a className="rz-play-back" href="/">Back to site</a>

      {!playing && (
        <main className="rz-play-gate" id="content">
          {tourOk && !reduce ? (
            <video
              className="rz-play-still"
              src={TOUR_SRC}
              poster={still}
              muted
              loop
              playsInline
              autoPlay
              onError={() => setTourOk(false)}
            />
          ) : posterOk ? (
            <img
              className="rz-play-still"
              src={TOUR_POSTER}
              alt=""
              width={1920}
              height={1080}
              onError={() => setPosterOk(false)}
            />
          ) : (
            <picture>
              <source media="(max-width: 900px)" srcSet={LOBBY_STILL_M} />
              <img
                className="rz-play-still"
                src={LOBBY_STILL}
                alt=""
                width={1440}
                height={900}
              />
            </picture>
          )}
          <section className="rz-play-card" aria-labelledby="play-title">
            <p className="rz-play-kicker">Rhozeland</p>
            <h1 id="play-title">Walk the house</h1>
            <p className="rz-play-copy">Step inside Rhozeland. Meet the team, try on the merch, see the latest work.</p>
            <div className="rz-play-actions">
              <button type="button" className="rz-play-enter" onClick={() => start(false)}>Enter</button>
              <button type="button" className="rz-play-fly" onClick={() => start(true)}>Fly in from the city</button>
            </div>
            <p className="rz-play-hint">{hint}</p>
          </section>
        </main>
      )}

      {playing && (
        <div className="rz-play-stage">
          {gate === "loading" && (
            <div className="rz-play-load" role="status">Opening the house</div>
          )}
          {gate === "failed" && (
            <div className="rz-play-fail" role="alert">
              <p>The house did not open.</p>
              <a href={src || PLAY_ORIGIN} target="_blank" rel="noopener noreferrer">Open the space in a new tab</a>
            </div>
          )}
          {/* Lazy: this frame is mounted only after Enter or Fly in. */}
          <iframe
            className="rz-play-frame"
            src={src}
            allow="fullscreen; autoplay; xr-spatial-tracking; gyroscope; accelerometer"
            allowFullScreen
            title="Rhozeland space"
            onLoad={onFrameLoad}
          />
          {/* Phone: the first tap or drag on the house closes the hint so it does not sit on the joystick. */}
          {gate === "ready" && hintOpen && touch && (
            <div
              className="rz-play-hint-catch"
              aria-hidden="true"
              onPointerDown={() => setHintOpen(false)}
              onTouchStart={() => setHintOpen(false)}
              onPointerMove={(event) => {
                // A drag counts. A stray hover does not.
                if (event.pointerType === "touch" || event.buttons > 0) setHintOpen(false);
              }}
            />
          )}
          {gate === "ready" && hintOpen && (
            <div className="rz-play-controls" role="status">
              <span>{hint}</span>
              <a href={src || PLAY_ORIGIN} target="_blank" rel="noopener noreferrer">Open in a new tab</a>
              <button type="button" onClick={() => setHintOpen(false)}>Got it</button>
            </div>
          )}
          {gate === "ready" && !hintOpen && (
            <a className="rz-play-fallback" href={src || PLAY_ORIGIN} target="_blank" rel="noopener noreferrer">
              Open in a new tab
            </a>
          )}
        </div>
      )}
    </div>
  );
}
