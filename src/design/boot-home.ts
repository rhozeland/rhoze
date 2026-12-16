// Homepage behaviour only. No project app, no React. The glass controls and the
// word springs live here. The shader arrives later, after the page is up.

type Reel = {
  name: string;
  href: string;
  tag: string;
  src: string;
  poster: string;
  start: number;
  span: number;
  focus: [number, number];
  zoom: number;
};

// Only 1080-or-taller masters. Each one loops the few seconds where the face stays in frame.
const REELS: Reel[] = [
  { name: "Runner's Club", href: "/project/runners-club", tag: "Campaign", src: "/hero/runners-club.mp4", poster: "/work/runners-club-cover.webp", start: 0.95, span: 0.4, focus: [0.5, 0.64], zoom: 1 },
  { name: "Rising Phoenix", href: "/project/jsal-rising-phoenix", tag: "Live", src: "/hero/jsal.mp4", poster: "/covers/jsal-rising-phoenix-16x9.webp", start: 2.6, span: 0.8, focus: [0.5, 0.48], zoom: 1 },
  { name: "Toronto Blockchain Week", href: "/project/toronto-blockchain-week", tag: "Event", src: "/videos/rz-toronto-blockchain-week.mp4", poster: "/galleries/toronto-blockchain-week/01.jpg", start: 0.4, span: 8, focus: [0.42, 0.5], zoom: 1 },
  { name: "Ess B", href: "/project/just-call-me-ess-b", tag: "Music", src: "/hero/ess-b.mp4", poster: "/covers/just-call-me-ess-b.webp", start: 0.25, span: 1.4, focus: [0.5, 0.42], zoom: 1 },
];

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const lowEnd = () => {
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return true;
  if ((nav.deviceMemory || 8) <= 2) return true;
  if ((navigator.hardwareConcurrency || 4) <= 2) return true;
  return false;
};

function spring(current: number, target: number, vel: number, dt: number, k = 260, d = 22) {
  const acc = (target - current) * k - vel * d;
  const nextVel = vel + acc * dt;
  return { v: current + nextVel * dt, vel: nextVel };
}

export function bootHome() {
  document.documentElement.classList.add("rz-cinema", "rz-flux-home", "rz-home-page");
  const hero = document.querySelector<HTMLElement>(".cine-hero");
  if (!hero) return;
  const video = hero.querySelector<HTMLVideoElement>(".cine-video");
  const canvas = hero.querySelector<HTMLCanvasElement>(".cine-gl");
  const name = hero.querySelector<HTMLElement>(".cine-now");
  const link = hero.querySelector<HTMLAnchorElement>(".cine-open");
  const tabs = [...hero.querySelectorAll<HTMLButtonElement>("[data-reel]")];
  const orb = hero.querySelector<HTMLElement>(".cine-orb");
  const sag = hero.querySelector<SVGPathElement>(".cine-sag");
  const ball = hero.querySelector<SVGCircleElement>(".cine-ball");
  let index = 0;
  let intro: { restart: () => void; stop: () => void } | null = null;
  let scrub = 0;
  let scrubTarget = 0;
  let scrubVel = 0;
  let dragging = false;
  let orbX = 0;
  let orbTarget = 0;
  let orbVel = 0;
  let last = performance.now();
  const born = last;

  const loadReel = (i: number, reveal: boolean) => {
    const reel = REELS[i];
    if (!reel || !video) return;
    index = i;
    tabs.forEach((tab, n) => tab.setAttribute("aria-selected", n === i ? "true" : "false"));
    if (name) name.textContent = reel.name;
    if (link) {
      link.href = reel.href;
      link.textContent = reel.name;
    }
    hero.dataset.reel = String(i);
    // The shader reads this so the crop matches the shot. CSS uses the same point when there is no shader.
    video.dataset.focus = `${reel.focus[0]} ${reel.focus[1]}`;
    video.dataset.zoom = String(reel.zoom);
    video.style.objectPosition = `${reel.focus[0] * 100}% ${reel.focus[1] * 100}%`;
    if (reduced()) {
      video.pause();
      video.removeAttribute("src");
      video.poster = reel.poster;
      hero.classList.add("is-still", "is-footage");
      return;
    }
    if (video.getAttribute("src") !== reel.src) {
      video.poster = reel.poster;
      video.preload = "auto";
      video.src = reel.src;
      // preload none would wait for play(), and play() was waiting for metadata. Load it on purpose.
      video.load();
      video.addEventListener("loadedmetadata", () => {
        video.currentTime = reel.start;
        void video.play().catch(() => undefined);
      }, { once: true });
    } else if (Math.abs(video.currentTime - reel.start) > reel.span) {
      video.currentTime = reel.start;
    }
    scrubTarget = 0;
    if (reveal) intro?.restart();
    const tab = tabs[i];
    if (tab && orb) orbTarget = tab.offsetLeft + tab.offsetWidth / 2;
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => loadReel(Number(tab.dataset.reel), true));
  });

  const string = hero.querySelector<SVGSVGElement>(".cine-string");
  const setScrub = (clientX: number) => {
    if (!string) return;
    const r = string.getBoundingClientRect();
    scrubTarget = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  };
  string?.addEventListener("pointerdown", (e) => {
    dragging = true;
    string.setPointerCapture(e.pointerId);
    setScrub(e.clientX);
  });
  string?.addEventListener("pointermove", (e) => { if (dragging) setScrub(e.clientX); });
  const endDrag = () => { dragging = false; };
  string?.addEventListener("pointerup", endDrag);
  string?.addEventListener("pointercancel", endDrag);

  hero.querySelectorAll<HTMLElement>("[data-flux-light]").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--lx", `${e.clientX - r.left}px`);
      el.style.setProperty("--ly", `${e.clientY - r.top}px`);
    });
  });

  // Words fall into place on a spring, one after another.
  const words = [...document.querySelectorAll<HTMLElement>(".cine-w")];
  const wordState = words.map(() => ({ y: 48, vel: 0, o: 0 }));
  words.forEach((el) => { el.style.opacity = "0"; el.style.transform = "translateY(48px)"; });

  const fan = document.querySelector<HTMLElement>(".cine-fan");
  const fanItems = [...document.querySelectorAll<HTMLElement>(".cine-fan-item")];
  const fanLift = fanItems.map(() => ({ v: 80, vel: 0 }));

  const tick = (now: number) => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    words.forEach((el, i) => {
      const delay = i * 0.07;
      const t = Math.max(0, (now - born) / 1000 - 0.12 - delay);
      if (t <= 0) return;
      const next = spring(wordState[i].y, 0, wordState[i].vel, dt, 180, 16);
      wordState[i].y = next.v;
      wordState[i].vel = next.vel;
      wordState[i].o += (1 - wordState[i].o) * Math.min(1, dt * 6);
      el.style.transform = `translateY(${wordState[i].y.toFixed(2)}px)`;
      el.style.opacity = wordState[i].o.toFixed(3);
    });
    const live = tabs[index];
    if (live) orbTarget = live.offsetLeft + live.offsetWidth / 2;
    const orbNext = spring(orbX, orbTarget, orbVel, dt, 320, 24);
    orbX = orbNext.v;
    orbVel = orbNext.vel;
    if (orb) orb.style.transform = `translate(${orbX}px, -50%) translateX(-50%)`;
    if (!dragging && video && video.duration && !reduced()) scrubTarget = video.currentTime / video.duration;
    const scrubNext = spring(scrub, scrubTarget, scrubVel, dt, 240, 20);
    scrub = scrubNext.v;
    scrubVel = scrubNext.vel;
    if (dragging && video && video.duration) video.currentTime = scrub * video.duration;
    const w = 600;
    const x = 20 + scrub * (w - 40);
    const sagY = 18 + Math.sin(scrub * Math.PI) * 28;
    if (sag) sag.setAttribute("d", `M20 22 Q ${x.toFixed(1)} ${sagY.toFixed(1)} ${w - 20} 22`);
    if (ball) {
      ball.setAttribute("cx", x.toFixed(1));
      ball.setAttribute("cy", (22 + (sagY - 22) * 0.5).toFixed(1));
      ball.setAttribute("r", "16");
    }
    if (fan) {
      const rect = fan.getBoundingClientRect();
      const view = window.innerHeight || 1;
      const p = Math.min(1, Math.max(0, (view * 0.9 - rect.top) / (view * 0.45)));
      fanItems.forEach((el, i) => {
        const next = spring(fanLift[i].v, (1 - p) * 90, fanLift[i].vel, dt, 140, 16);
        fanLift[i].v = next.v;
        fanLift[i].vel = next.vel;
        el.style.setProperty("--lift", `${fanLift[i].v.toFixed(1)}px`);
      });
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  if (tabs[0] && orb) orbTarget = tabs[0].offsetLeft + tabs[0].offsetWidth / 2;
  // Stay on the opening screen. A restored scroll used to hide the film on a phone.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  if (!location.hash) scrollTo(0, 0);
  video?.addEventListener("playing", () => hero.classList.add("is-footage"));
  video?.addEventListener("timeupdate", () => {
    const reel = REELS[index];
    if (!reel || dragging || !video.duration) return;
    const end = Math.min(video.duration - 0.04, reel.start + reel.span);
    if (video.currentTime >= end) video.currentTime = reel.start;
  });
  if (!reduced()) {
    // The film starts with the page. The shader can arrive a moment later.
    loadReel(0, false);
    const start = () => {
      if (lowEnd() || !canvas || !video) {
        hero.classList.add("is-footage");
        return;
      }
      void import("./cine-gl").then((m) => {
        intro = m.playIntro(canvas, video);
        canvas.addEventListener("cine-open", () => hero.classList.add("is-footage"));
        const lens = hero.querySelector<HTMLElement>(".cine-lens");
        if (lens) void m.mountLens(lens);
        hero.querySelectorAll<HTMLElement>(".cine-row").forEach((row) => {
          let stop: (() => void) | null = null;
          row.addEventListener("pointerenter", () => {
            const board = row.querySelector<HTMLCanvasElement>(".cine-ripple");
            const media = row.querySelector<HTMLVideoElement>("video") || row.querySelector<HTMLImageElement>("img");
            if (!board || !media || board.dataset.on) return;
            board.dataset.on = "1";
            stop = m.playRipple(board, media);
          });
          row.addEventListener("pointerleave", () => { stop?.(); stop = null; });
        });
      }).catch(() => undefined);
    };
    window.addEventListener("load", () => {
      const go = () => start();
      if ("requestIdleCallback" in window) requestIdleCallback(go, { timeout: 1800 });
      else setTimeout(go, 600);
    }, { once: true });
  } else if (video) {
    video.poster = REELS[0].poster;
  }

  // Hover films stay unloaded until a pointer actually arrives.
  document.querySelectorAll<HTMLElement>(".cine-row[data-src]").forEach((row) => {
    const clip = row.querySelector<HTMLVideoElement>("video");
    row.addEventListener("pointerenter", () => {
      if (!clip || reduced()) return;
      const src = row.dataset.src;
      if (src && clip.getAttribute("src") !== src) clip.src = src;
      void clip.play().catch(() => undefined);
    });
    row.addEventListener("pointerleave", () => { clip?.pause(); });
  });
}
