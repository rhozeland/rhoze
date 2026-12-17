// Homepage behaviour only. No project app, no React. The glass controls and the
// word springs live here. The shader arrives later, after the page is up.

type Shot = { place: [number, number]; zoom: number };
type Reel = {
  name: string;
  href: string;
  tag: string;
  src: string;
  // A 720p copy. A phone plays this instead of the desktop master.
  phoneSrc?: string;
  poster: string;
  start: number;
  span: number;
  // Where the face sits in the picture. Desktop parks it on the right; a phone parks it up top.
  subject: [number, number];
  desk: Shot;
  phone: Shot;
  // Hide this tab on a wide screen. The phone still plays it.
  skipDesk?: boolean;
};

// Only 1080-or-taller masters. Subject is the face, measured from the top-left of the frame.
// Each window is a stretch where that face stays upright and readable. The hair-flip and the keyboard cut are left out.
// Desktop parks the face in the right third, zoomed out enough to keep the head and the shoulders. A phone parks the face up top.
const REELS: Reel[] = [
  // The earlier loop was a giant profile. 8.42–8.68 is the kneel: whole head, both shoulders, face clear, before her hand covers it.
  // The still is this same frame, so the opening does not stack two different faces.
  { name: "Runner's Club", href: "/project/runners-club", tag: "Campaign", src: "/hero/runners-club.mp4", phoneSrc: "/hero/runners-club-720.mp4", poster: "/hero/runners-club-poster.webp", start: 8.42, span: 0.26, subject: [0.48, 0.46], desk: { place: [0.70, 0.42], zoom: 1.30 }, phone: { place: [0.5, 0.30], zoom: 1.26 } },
  // The hold is the still two-shot: both faces sharp, her face in the right third, the words on the basket.
  { name: "Rising Phoenix", href: "/project/jsal-rising-phoenix", tag: "Live", src: "/hero/jsal.mp4", phoneSrc: "/hero/jsal-720.mp4", poster: "/covers/jsal-rising-phoenix-16x9.webp", start: 0.3, span: 0.7, subject: [0.68, 0.45], desk: { place: [0.73, 0.24], zoom: 1 }, phone: { place: [0.52, 0.28], zoom: 1.35 } },
  { name: "Toronto Blockchain Week", href: "/project/toronto-blockchain-week", tag: "Event", src: "/videos/rz-toronto-blockchain-week.mp4", poster: "/galleries/toronto-blockchain-week/01.jpg", start: 1.2, span: 5, subject: [0.55, 0.28], desk: { place: [0.76, 0.34], zoom: 1.65 }, phone: { place: [0.5, 0.26], zoom: 1.3 } },
  { name: "Ess B", href: "/project/just-call-me-ess-b", tag: "Live", src: "/hero/ess-b.mp4", phoneSrc: "/hero/ess-b-720.mp4", poster: "/covers/just-call-me-ess-b.webp", start: 0.4, span: 1.05, subject: [0.55, 0.3], desk: { place: [0.72, 0.38], zoom: 1.15 }, phone: { place: [0.5, 0.2], zoom: 1.08 } },
  // The night's stills, graded, with her face in frame. The title in the case file is After The Night Ends.
  { name: "After The Night Ends", href: "/project/semiah-after-the-night-ends", tag: "Event", src: "/videos/after-the-night-ends.mp4", phoneSrc: "/videos/after-the-night-ends-720.mp4", poster: "/covers/semiah-after-the-night-ends-16x9.webp", start: 0.4, span: 8, subject: [0.42, 0.48], desk: { place: [0.58, 0.42], zoom: 1.05 }, phone: { place: [0.42, 0.32], zoom: 1.15 } },
];

const phoneFrame = () => matchMedia("(max-width: 720px)").matches;
// A phone plays the 720p file. A wide screen plays the 1080 master.
const clipFor = (reel: Reel) => (phoneFrame() && reel.phoneSrc ? reel.phoneSrc : reel.src);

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
  // Two players. The one the visitor can see never has its address changed.
  const slots = [...hero.querySelectorAll<HTMLVideoElement>("video.cine-video")];
  if (slots.length < 2 && slots[0]) {
    const spare = document.createElement("video");
    spare.className = "cine-video";
    spare.muted = true;
    spare.playsInline = true;
    spare.setAttribute("playsinline", "");
    spare.preload = "none";
    slots[0].after(spare);
    slots.push(spare);
  }
  slots.forEach((v) => { v.muted = true; v.defaultMuted = true; v.playsInline = true; });
  let live: HTMLVideoElement | null = null;
  let spare = slots[1] || slots[0];
  let cueToken = 0;
  let switching = false;
  const video = () => live;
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
  // How long one project stays up before the liquid hand-off.
  const HOLD = 6.5;
  let hold = 0;
  let warp = 0;
  let warpVel = 0;
  let lensX = 0;
  let lensTarget = 0;
  let lensVel = 0;
  let picking = false;

  // Ess B stays on a phone. On a desktop the tab is gone, so that close-up never opens there.
  const showTabs = () => {
    const phone = phoneFrame();
    tabs.forEach((tab, n) => { tab.hidden = !phone && !!REELS[n]?.skipDesk; });
  };

  const promote = (el: HTMLVideoElement) => {
    slots.forEach((v) => v.classList.toggle("is-live", v === el));
    live = el;
    spare = slots.find((v) => v !== el) || el;
    hero.classList.add("is-footage");
  };
  // Load into a player that is not on screen. Show it only after `playing`.
  const cue = (el: HTMLVideoElement, src: string, start: number, token: string | number, done: () => void) => {
    el.dataset.cue = String(token);
    let started = false;
    const finish = () => {
      if (started || el.dataset.cue !== String(token)) return;
      if (el.seeking || el.readyState < 2) {
        el.addEventListener("seeked", finish, { once: true });
        return;
      }
      started = true;
      done();
    };
    const playFrom = () => {
      if (token !== cueToken) return;
      const begin = () => { if (token === cueToken) void el.play().then(() => finish()).catch(() => undefined); };
      el.addEventListener("playing", finish, { once: true });
      if (Math.abs((el.currentTime || 0) - start) > 0.08) {
        el.addEventListener("seeked", begin, { once: true });
        try { el.currentTime = start; } catch { begin(); }
      } else begin();
    };
    if (el.getAttribute("src") !== src) {
      el.preload = "auto";
      el.src = src;
      el.addEventListener("loadedmetadata", playFrom, { once: true });
    } else if (el.readyState >= 1) playFrom();
    else el.addEventListener("loadedmetadata", playFrom, { once: true });
  };
  const loadReel = (i: number, reveal: boolean) => {
    if (!phoneFrame() && REELS[i]?.skipDesk) i = (i + 1) % REELS.length;
    const reel = REELS[i];
    if (!reel || !slots.length) return;
    index = i;
    hold = 0;
    tabs.forEach((tab, n) => tab.setAttribute("aria-selected", n === i ? "true" : "false"));
    if (name) name.textContent = reel.name;
    if (link) {
      link.href = reel.href;
      link.textContent = reel.name;
    }
    hero.dataset.reel = String(i);
    // Desktop keeps the face on the right. A phone keeps it in the top half, clear of the headline.
    const shot = phoneFrame() ? reel.phone : reel.desk;
    const spot = `${shot.place[0] * 100}% ${shot.place[1] * 100}%`;
    const still = hero.querySelector<HTMLImageElement>(".cine-poster");
    if (still) {
      still.style.setProperty("object-position", spot);
      if (still.getAttribute("src") !== reel.poster) still.src = reel.poster;
    }
    const src = clipFor(reel);
    const onScreen = live && live.classList.contains("is-live") && live.getAttribute("src") === src && !live.paused && live.readyState >= 2
      && live.currentTime >= reel.start - 0.08 && live.currentTime < reel.start + reel.span;
    if (onScreen) {
      live!.dataset.subject = `${reel.subject[0]} ${reel.subject[1]}`;
      live!.dataset.place = `${shot.place[0]} ${shot.place[1]}`;
      live!.dataset.zoom = String(shot.zoom);
      return;
    }
    if (reduced()) {
      slots.forEach((v) => { v.pause(); v.classList.remove("is-live"); });
      hero.classList.add("is-still", "is-footage");
      return;
    }
    const token = ++cueToken;
    switching = true;
    const incoming = live ? spare : slots[0];
    incoming.dataset.subject = `${reel.subject[0]} ${reel.subject[1]}`;
    incoming.dataset.place = `${shot.place[0]} ${shot.place[1]}`;
    incoming.dataset.zoom = String(shot.zoom);
    incoming.style.objectPosition = spot;
    // The visible player keeps its file. This spare is the only one that loads.
    cue(incoming, src, reel.start, token, () => { switching = false; promote(incoming); });
    scrubTarget = 0;
    if (reveal && live) live.dataset.warp = "1";
    if (reveal) intro?.restart();
    const tab = tabs[i];
    if (tab && orb) orbTarget = tab.offsetLeft + tab.offsetWidth / 2;
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => loadReel(Number(tab.dataset.reel), true));
  });
  // Drag along the glass bar to land on a project. A click on a name does the same.
  const fluxBar = hero.querySelector<HTMLElement>(".cine-flux");
  const pickFrom = (clientX: number) => {
    if (!fluxBar) return;
    const r = fluxBar.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
    const i = Math.round(t * (REELS.length - 1));
    if (i !== index) loadReel(i, true);
  };
  fluxBar?.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest("button")) return;
    picking = true;
    fluxBar.setPointerCapture(e.pointerId);
    pickFrom(e.clientX);
  });
  fluxBar?.addEventListener("pointermove", (e) => { if (picking) pickFrom(e.clientX); });
  const endPick = () => { picking = false; };
  fluxBar?.addEventListener("pointerup", endPick);
  fluxBar?.addEventListener("pointercancel", endPick);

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

  // The headline stays solid. A fade-and-drop was landing on the subline and reading as grey type.
  const fan = document.querySelector<HTMLElement>(".cine-fan");
  const fanItems = [...document.querySelectorAll<HTMLElement>(".cine-fan-item")];
  const fanLift = fanItems.map(() => ({ v: 80, vel: 0 }));

  const tick = (now: number) => {
    const dt = Math.min(0.032, (now - last) / 1000);
    last = now;
    const live = tabs[index];
    if (live) orbTarget = live.offsetLeft + live.offsetWidth / 2;
    const orbNext = spring(orbX, orbTarget, orbVel, dt, 320, 24);
    orbX = orbNext.v;
    orbVel = orbNext.vel;
    if (orb) orb.style.transform = `translate(${orbX}px, -50%) translateX(-50%)`;
    const warpNext = spring(warp, 0, warpVel, dt, 80, 12);
    warp = warpNext.v;
    warpVel = warpNext.vel;
    const showing = video();
    if (showing) showing.dataset.warp = Math.max(0, warp).toFixed(3);
    document.documentElement.dataset.fluxShift = ((window.scrollY || 0) / 700).toFixed(3);
    const flux = hero.querySelector<HTMLElement>(".cine-flux");
    const lens = hero.querySelector<HTMLElement>(".cine-flux-lens");
    const seg = tabs[index];
    if (seg) {
      lensTarget = seg.offsetLeft;
      const lensNext = spring(lensX, lensTarget, lensVel, dt, 280, 22);
      lensX = lensNext.v;
      lensVel = lensNext.vel;
      if (lens) {
        lens.style.width = `${seg.offsetWidth}px`;
        lens.style.transform = `translate3d(${lensX.toFixed(1)}px, 0, 0)`;
      }
      seg.style.setProperty("--p", Math.min(1, hold / HOLD).toFixed(3));
    }
    if (!reduced() && !picking && !dragging) {
      hold += dt;
      if (hold >= HOLD) loadReel((index + 1) % REELS.length, true);
    }
    // Hold the playhead inside this reel's upright window. timeupdate alone misses a seek.
    const reelNow = REELS[index];
    const playingNow = video();
    if (!dragging && playingNow && reelNow && playingNow.duration && !reduced()) {
      const end = Math.min(playingNow.duration - 0.04, reelNow.start + reelNow.span);
      // Hold the last good frame. The spare is seeked off screen, then it takes over. Seeking the visible player used to go black.
      if (!playingNow.seeking && playingNow.currentTime >= end) {
        playingNow.pause();
        if (!switching && !spare.dataset.looping) {
          spare.dataset.looping = "1";
          const token = `loop-${index}-${Date.now()}`;
          spare.style.objectPosition = playingNow.style.objectPosition;
          cue(spare, playingNow.currentSrc || playingNow.getAttribute("src") || "", reelNow.start, token, () => {
            spare.dataset.looping = "";
            if (spare.dataset.cue !== token || switching) return;
            promote(spare);
          });
        }
      }
      scrubTarget = playingNow.currentTime / playingNow.duration;
    }
    const scrubNext = spring(scrub, scrubTarget, scrubVel, dt, 240, 20);
    scrub = scrubNext.v;
    scrubVel = scrubNext.vel;
    const scrubber = video();
    if (dragging && scrubber && scrubber.duration) scrubber.currentTime = scrub * scrubber.duration;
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
  window.addEventListener("resize", () => {
    showTabs();
    if (!phoneFrame() && REELS[index]?.skipDesk) {
      loadReel((index + 1) % REELS.length, false);
      return;
    }
    const reel = REELS[index];
    const showing = video();
    if (!reel || !showing) return;
    // Crossing the phone breakpoint loads the other size into the spare player.
    if (showing.getAttribute("src") !== clipFor(reel)) {
      loadReel(index, false);
      return;
    }
    const shot = phoneFrame() ? reel.phone : reel.desk;
    showing.dataset.place = `${shot.place[0]} ${shot.place[1]}`;
    showing.dataset.zoom = String(shot.zoom);
  });
  showTabs();
  if (!reduced()) {
    // The film starts with the page. The shader can arrive a moment later.
    loadReel(0, false);
    const start = () => {
      if (lowEnd() || !canvas || !slots[0]) {
        hero.classList.add("is-footage");
        return;
      }
      void import("./cine-gl").then((m) => {
        intro = m.playIntro(canvas, slots[0]);
        // is-footage already shows the film. is-open only fades the grade in once it has a frame.
        canvas.addEventListener("cine-open", () => hero.classList.add("is-footage", "is-open"));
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
  } else if (slots[0]) {
    const still = hero.querySelector<HTMLImageElement>(".cine-poster");
    if (still) still.src = REELS[0].poster;
  }

  // Hover films stay unloaded until a pointer actually arrives.
  // A small tilt and a light spot follow the pointer. Reduced motion stays flat.
  document.querySelectorAll<HTMLElement>(".cine-glass-card").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      if (reduced()) return;
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
      card.style.setProperty("--ry", `${(x * 8).toFixed(2)}deg`);
      card.style.setProperty("--lx", `${e.clientX - r.left}px`);
      card.style.setProperty("--ly", `${e.clientY - r.top}px`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
    });
  });
  // The loops themselves are armed in shared.js: hover on a desktop, in-view on a phone.
}
