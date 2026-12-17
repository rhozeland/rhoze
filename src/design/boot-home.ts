// Homepage behaviour only. No project app, no React. The glass controls and the
// word springs live here. The film is one reel; the tabs just follow it.

type Chapter = { name: string; href: string; tag: string };

// One file, five chapters, hard-cut. 5.5 seconds each, in the same order as the tabs.
// The faces are already cropped into the file, so the page never pans or swaps a source.
const SEGMENT = 5.5;
const CHAPTERS: Chapter[] = [
  { name: "Runner's Club", href: "/project/runners-club", tag: "Campaign" },
  { name: "Rising Phoenix", href: "/project/jsal-rising-phoenix", tag: "Live" },
  { name: "Toronto Blockchain Week", href: "/project/toronto-blockchain-week", tag: "Event" },
  // Ess B's reel is a red grade with his eyes shut. Lucky Charm is a clean face looking at the camera.
  { name: "Lucky Charm", href: "/project/lucky-charm-carina", tag: "Campaign" },
  { name: "After The Night Ends", href: "/project/semiah-after-the-night-ends", tag: "Event" },
];
// Wide screen plays the 1080 landscape reel. A phone plays the portrait reel. Chosen once.
const REEL = {
  desk: "/hero/hero-reel.mp4",
  phone: "/hero/hero-reel-mobile.mp4",
  deskPoster: "/hero/hero-reel-poster.webp",
  phonePoster: "/hero/hero-reel-mobile-poster.webp",
};

const phoneFrame = () => matchMedia("(max-width: 720px)").matches;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// Which chapter the playhead is inside. A hair under the cut still belongs to the chapter that is ending.
const chapterAt = (t: number) => {
  if (!Number.isFinite(t) || t < 0) return 0;
  return Math.min(CHAPTERS.length - 1, Math.max(0, Math.floor((t + 0.001) / SEGMENT)));
};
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
  // One player. A second element from an older page would sit on top and flash black, so it goes.
  hero.querySelectorAll("video.cine-video").forEach((el, n) => { if (n > 0) el.remove(); });
  const film = hero.querySelector<HTMLVideoElement>("video.cine-video");
  if (!film) return;
  film.muted = true;
  film.defaultMuted = true;
  film.playsInline = true;
  film.loop = true;
  film.autoplay = !reduced();
  film.preload = "auto";
  // The file is picked once, here, and never replaced. Swapping src is what used to freeze the frame.
  const phone = phoneFrame();
  const file = phone ? REEL.phone : REEL.desk;
  const poster = phone ? REEL.phonePoster : REEL.deskPoster;
  // Compare the path, not the raw attribute. A full address and a short one are the same file, and resetting src would start the download over.
  const have = film.currentSrc || film.getAttribute("src") || "";
  if (!have.endsWith(file)) film.src = file;
  if ((film.getAttribute("poster") || "") !== poster) film.poster = poster;
  film.preload = "auto";
  const name = hero.querySelector<HTMLElement>(".cine-now");
  const link = hero.querySelector<HTMLAnchorElement>(".cine-open");
  const tabs = [...hero.querySelectorAll<HTMLButtonElement>("[data-reel]")];
  const orb = hero.querySelector<HTMLElement>(".cine-orb");
  const sag = hero.querySelector<SVGPathElement>(".cine-sag");
  const ball = hero.querySelector<SVGCircleElement>(".cine-ball");
  let index = 0;
  let scrub = 0;
  let scrubTarget = 0;
  let scrubVel = 0;
  let dragging = false;
  let orbX = 0;
  let orbTarget = 0;
  let orbVel = 0;
  let last = performance.now();
  let lensX = 0;
  let lensTarget = 0;
  let lensVel = 0;
  let picking = false;
  // While a tap is still finding its chapter, the playhead can sit near 0.3s. Don't let that paint the wrong name.
  let holding = false;
  let seekToken = 0;

  // Slide the phone bar so the playing name is fully on screen. The page itself does not move.
  const bringTab = (i: number) => {
    const bar = hero.querySelector<HTMLElement>(".cine-flux");
    const tab = tabs[i];
    if (!bar || !tab || bar.scrollWidth <= bar.clientWidth + 4) return;
    const left = tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2;
    bar.scrollTo({ left: Math.max(0, left), behavior: "auto" });
  };

  // Paint the tab that matches the chapter. Does not touch the film.
  const showChapter = (i: number) => {
    const chapter = CHAPTERS[i];
    if (!chapter || (i === index && tabs[i]?.getAttribute("aria-selected") === "true")) {
      index = i;
      return;
    }
    index = i;
    tabs.forEach((tab, n) => tab.setAttribute("aria-selected", n === i ? "true" : "false"));
    if (name) name.textContent = chapter.name;
    if (link) {
      link.href = chapter.href;
      link.textContent = chapter.name;
    }
    // Not data-reel: that name belongs to the tabs, and putting it here made the section look like a sixth tab.
    hero.dataset.chapter = String(i);
    bringTab(i);
  };
  // A tap lands on that chapter. Two things used to throw it back to ~0.3s:
  // setting currentTime before that chapter was seekable (Chrome clamps to the opening buffer),
  // and calling play() while the seek is still in flight (Chrome cancels the seek).
  const jumpTo = (i: number) => {
    const n = Math.min(CHAPTERS.length - 1, Math.max(0, i));
    const to = n * SEGMENT + 0.08;
    const token = ++seekToken;
    const started = performance.now();
    holding = true;
    showChapter(n);
    bringTab(n);
    let timer = 0;
    const clearTimer = () => { if (timer) window.clearTimeout(timer); timer = 0; };
    const resume = () => {
      clearTimer();
      if (token !== seekToken) return;
      holding = false;
      if (!reduced() && film.paused) void film.play().catch(() => undefined);
    };
    const go = () => {
      if (token !== seekToken) return;
      clearTimer();
      if (film.readyState < 1) {
        film.addEventListener("loadedmetadata", go, { once: true });
        return;
      }
      // Already on that frame. No seek, so `seeked` would never arrive.
      if (Math.abs(film.currentTime - to) <= 0.4) {
        resume();
        return;
      }
      const reach = film.seekable.length ? film.seekable.end(film.seekable.length - 1) : 0;
      const waited = performance.now() - started;
      // Don't assign a time the browser cannot reach yet. That assignment is what snaps back to the opening.
      if (reach + 0.05 < to && waited < 2500) {
        film.addEventListener("progress", go, { once: true });
        timer = window.setTimeout(go, 160);
        return;
      }
      // Hold the playhead. play() before `seeked` cancels the jump.
      film.pause();
      const onSeeked = () => {
        if (token !== seekToken) return;
        clearTimer();
        // Landed in the chapter: play. Still on the opening: the seek was clamped, so try again.
        if (Math.abs(film.currentTime - to) <= 0.45 || performance.now() - started > 3000) resume();
        else {
          film.addEventListener("progress", go, { once: true });
          timer = window.setTimeout(go, 160);
        }
      };
      film.addEventListener("seeked", onSeeked, { once: true });
      // A rejected seek never fires `seeked`. Check again shortly so the film cannot sit paused.
      timer = window.setTimeout(() => {
        film.removeEventListener("seeked", onSeeked);
        go();
      }, 420);
      try { film.currentTime = to; } catch { film.addEventListener("loadeddata", go, { once: true }); }
    };
    go();
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => jumpTo(Number(tab.dataset.reel)));
  });
  // Drag along the glass bar to land on a project. A click on a name does the same.
  const fluxBar = hero.querySelector<HTMLElement>(".cine-flux");
  const pickFrom = (clientX: number) => {
    if (!fluxBar) return;
    const r = fluxBar.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (clientX - r.left) / Math.max(1, r.width)));
    const i = Math.round(t * (CHAPTERS.length - 1));
    if (i !== index) jumpTo(i);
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
    document.documentElement.dataset.fluxShift = ((window.scrollY || 0) / 700).toFixed(3);
    // The tab follows the playhead. Nothing here pauses, seeks, or changes the file.
    if (!picking && !dragging && !holding && film.readyState >= 1) showChapter(chapterAt(film.currentTime));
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
      const into = (film.currentTime || 0) - index * SEGMENT;
      seg.style.setProperty("--p", Math.min(1, Math.max(0, into / SEGMENT)).toFixed(3));
    }
    if (film.duration) scrubTarget = film.currentTime / film.duration;
    const scrubNext = spring(scrub, scrubTarget, scrubVel, dt, 240, 20);
    scrub = scrubNext.v;
    scrubVel = scrubNext.vel;
    if (dragging && film.duration) film.currentTime = scrub * film.duration;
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
  showChapter(0);
  if (reduced()) {
    // A still first frame. The reel does not start on its own.
    film.pause();
    film.autoplay = false;
  } else {
    // Play as soon as the first frames are in. Calling play() before that used to fail once and never retry, so the film sat for seconds.
    film.autoplay = true;
    const kick = () => { if (film.paused) void film.play().catch(() => undefined); };
    film.addEventListener("loadeddata", kick);
    if (film.readyState >= 2) kick();
  }
  // Row ripples stay on the work list. They never draw on the hero.
  const armRows = () => {
    if (lowEnd() || reduced()) return;
    void import("./cine-gl").then((m) => {
      const glass = hero.querySelector<HTMLElement>(".cine-lens");
      if (glass) void m.mountLens(glass);
      document.querySelectorAll<HTMLElement>(".cine-row").forEach((row) => {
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
    if ("requestIdleCallback" in window) requestIdleCallback(armRows, { timeout: 1800 });
    else setTimeout(armRows, 600);
  }, { once: true });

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
