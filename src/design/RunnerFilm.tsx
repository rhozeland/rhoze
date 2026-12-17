import { useEffect, useRef } from "react";

// The second screen on Runner's Club: the film, full bleed, with the same glass scrubber as the homepage.
export function RunnerFilm() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const video = root.querySelector("video");
    const sag = root.querySelector<SVGPathElement>(".cine-sag");
    const ball = root.querySelector<SVGCircleElement>(".cine-ball");
    const string = root.querySelector<SVGSVGElement>(".cine-string");
    if (!video || !sag || !ball || !string) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let scrub = 0;
    let target = 0;
    let vel = 0;
    let drag = false;
    let last = performance.now();
    let frame = 0;
    const start = () => {
      const src = video.dataset.src;
      if (src && video.getAttribute("src") !== src) video.src = src;
      video.muted = true;
      video.playsInline = true;
      void video.play().catch(() => undefined);
    };
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || reduced) { video.pause(); return; }
      start();
    }, { threshold: 0.35 });
    io.observe(root);
    // A tap on the poster starts the film in the same gesture. Autoplay alone is ignored on a phone.
    video.addEventListener("click", start);
    const place = (clientX: number) => {
      const box = string.getBoundingClientRect();
      target = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    };
    const down = (e: PointerEvent) => { drag = true; string.setPointerCapture(e.pointerId); place(e.clientX); };
    const move = (e: PointerEvent) => { if (drag) place(e.clientX); };
    const up = () => { drag = false; };
    string.addEventListener("pointerdown", down);
    string.addEventListener("pointermove", move);
    string.addEventListener("pointerup", up);
    string.addEventListener("pointercancel", up);
    const tick = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (!drag && video.duration) target = video.currentTime / video.duration;
      const acc = (target - scrub) * 240 - vel * 20;
      vel += acc * dt;
      scrub += vel * dt;
      if (drag && video.duration) video.currentTime = scrub * video.duration;
      const x = 20 + scrub * 560;
      const sagY = 18 + Math.sin(scrub * Math.PI) * 28;
      sag.setAttribute("d", `M20 22 Q ${x.toFixed(1)} ${sagY.toFixed(1)} 580 22`);
      ball.setAttribute("cx", x.toFixed(1));
      ball.setAttribute("cy", (22 + (sagY - 22) * 0.5).toFixed(1));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      io.disconnect();
      video.removeEventListener("click", start);
      cancelAnimationFrame(frame);
      string.removeEventListener("pointerdown", down);
      string.removeEventListener("pointermove", move);
      string.removeEventListener("pointerup", up);
      string.removeEventListener("pointercancel", up);
    };
  }, []);
  return (
    <section className="cine-rc-film" ref={ref} aria-label="Runner's Club film">
      <video data-src="/videos/rc1.mp4" poster="/covers/runners-club-16x9.webp" muted playsInline loop preload="none" />
      <svg className="cine-string" viewBox="0 0 600 90" role="slider" aria-label="Scrub the film" aria-valuemin={0} aria-valuemax={100}>
        <path className="cine-sag" d="M20 22 Q 300 22 580 22" />
        <circle className="cine-ball" cx="20" cy="22" r="16" />
      </svg>
    </section>
  );
}
