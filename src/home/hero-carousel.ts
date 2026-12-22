// Home hero carousel. The cards, posters and links are plain markup in index.html, so the hero is never blank.
// This module adds the motion (drag with inertia, wheel, arrow keys, pill controls), lazy clips that only play on screen,
// a CSS 3D layout, and, on capable devices, the WebGL cylinder from hero-gl.ts drawn over the same cards.
import type { HeroGL } from "./hero-gl";

export function initHeroCarousel() {
  const stage = document.getElementById("rzHx");
  if (!stage) return;
  const track = stage.querySelector<HTMLElement>(".rz-hx-track")!;
  const canvas = stage.querySelector<HTMLCanvasElement>(".rz-hx-gl")!;
  const cards = Array.from(stage.querySelectorAll<HTMLAnchorElement>(".rz-hx-card"));
  const titleBox = stage.querySelector<HTMLAnchorElement>(".rz-hx-title")!;
  const toggle = stage.querySelector<HTMLButtonElement>("[data-hx-toggle]")!;
  const n = cards.length;
  if (!n) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const force = new URLSearchParams(location.search).get("hero"); // ?hero=gl or ?hero=css, for checking either version
  const slides = cards.map((card) => ({ card, img: card.querySelector("img")!, video: null as HTMLVideoElement | null, src: card.dataset.video || "", title: card.dataset.title || "", kenBurns: card.hasAttribute("data-kb") }));

  let pos = 0, target = 0, vel = 0, active = -1, raf = 0, last = 0, hold = 0;
  let dragging = false, hover = false, inView = false, playing = !reduced, dirty = true;
  let cardW = 0, cardH = 0, stageW = 0, stageH = 0, step = 0, lift = 0;
  let gl: HeroGL | null = null, glOn = false;

  const wrap = (o: number) => { o = ((o % n) + n) % n; return o > n / 2 ? o - n : o; };
  const smooth = (a: number, b: number, x: number) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

  function measure() {
    stageW = stage!.clientWidth; stageH = stage!.clientHeight;
    cardW = cards[0].offsetWidth; cardH = cards[0].offsetHeight;
    step = cardW * 1.05;
    lift = stageH / 2 - (track.offsetTop + track.offsetHeight / 2); // cards sit a little above centre, leaving room for the pill
    if (gl) gl.resize(stageW, stageH);
    dirty = true;
  }

  function ensureVideo(i: number) {
    const s = slides[i];
    if (s.video || !s.src) return;
    const v = document.createElement("video");
    v.muted = true; v.loop = true; v.playsInline = true; v.preload = "metadata"; v.poster = s.img.currentSrc || s.img.src;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
    (v as any).disablePictureInPicture = true;
    v.addEventListener("playing", () => s.card.classList.add("is-live"), { once: true });
    v.src = s.src;
    s.card.appendChild(v);
    s.video = v;
  }
  /** Only the three cards on screen ever load or play a clip; everything else is paused. */
  function syncMedia() {
    const run = playing && inView && !document.hidden;
    slides.forEach((s, i) => {
      const near = Math.abs(wrap(i - target)) <= 1.01;
      if (Math.abs(wrap(i - target)) <= 2.01) s.img.loading = "eager";
      if (near) ensureVideo(i);
      if (!s.video) return;
      if (near && run) { const p = s.video.play(); if (p) p.catch(() => {}); } else s.video.pause();
    });
    stage!.classList.toggle("is-paused", !playing);
  }

  function setActive(i: number) {
    if (i === active) return;
    const dir = active < 0 ? 0 : wrap(i - active) >= 0 ? 1 : -1;
    active = i;
    const s = slides[i];
    titleBox.href = s.card.href;
    const spans = Array.from(titleBox.querySelectorAll("span"));
    const old = spans.pop();
    spans.forEach((sp) => sp.remove()); // titles still on their way out when the next change arrives
    const next = document.createElement("span");
    next.textContent = s.title;
    if (old && dir && !reduced) {
      next.className = dir > 0 ? "from-r" : "from-l";
      old.className = dir > 0 ? "to-l" : "to-r";
      old.setAttribute("aria-hidden", "true");
      titleBox.appendChild(next);
      void next.offsetWidth;
      next.className = "";
      setTimeout(() => old.remove(), 320);
    } else { if (old) old.remove(); titleBox.appendChild(next); }
    cards.forEach((c, k) => { c.tabIndex = k === i ? 0 : -1; c.setAttribute("aria-hidden", k === i ? "false" : "true"); });
    syncMedia();
  }

  /** CSS 3D layout. Also keeps the click areas in place while the WebGL picture is showing. */
  function layout() {
    slides.forEach((s, i) => {
      const o = wrap(i - pos), a = Math.abs(o), st = s.card.style;
      if (a > 2.2) { st.visibility = "hidden"; return; }
      st.visibility = "visible";
      st.transformOrigin = (o > 0 ? "left" : "right") + " center";
      st.transform = "translate3d(" + (o * step).toFixed(2) + "px,0,0) rotateY(" + (-Math.max(-1.5, Math.min(1.5, o)) * 26).toFixed(2) + "deg)";
      st.opacity = String(1 - smooth(1.3, 2.05, a));
      st.zIndex = String(10 - Math.round(a * 2));
    });
  }

  function frame(t: number) {
    raf = 0;
    if (!inView || document.hidden) return;
    const dt = last ? Math.min((t - last) / 1000, 0.05) : 0.016; last = t;
    if (!dragging) {
      if (reduced) { pos = target; vel = 0; }
      else {
        vel += (-110 * (pos - target) - 19 * vel) * dt; // spring towards the resting card, carrying the release speed
        pos += vel * dt;
        if (Math.abs(pos - target) < 0.0004 && Math.abs(vel) < 0.002) { pos = target; vel = 0; }
      }
      if (playing && !hover && pos === target) { hold += dt; if (hold > 8) { hold = 0; target += 1; syncMedia(); } } else hold = 0;
    }
    setActive(((Math.round(pos) % n) + n) % n);
    if (dirty || pos !== target || dragging) { layout(); dirty = pos !== target; }
    if (gl) {
      const ok = gl.render({ pos, cardW, cardH, stageW, stageH, lift, radius: Math.min(24, cardW * 0.03), time: t, still: reduced });
      if (ok && !glOn) { glOn = true; stage!.classList.add("is-gl"); }
      if (!ok) dropGL();
    }
    if (gl || pos !== target || dragging || playing) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && inView && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };
  function dropGL() { gl = null; glOn = false; stage!.classList.remove("is-gl"); dirty = true; } // back to the CSS cards, which never left
  const go = (d: number) => { target = Math.round(target) + d; hold = 0; syncMedia(); kick(); };

  // Drag with inertia
  let startX = 0, startPos = 0, lastX = 0, lastT = 0, speed = 0, moved = false, pid = -1;
  stage.addEventListener("pointerdown", (e) => {
    if ((e.target as HTMLElement).closest(".rz-hx-pill") || (e.pointerType === "mouse" && e.button !== 0)) return;
    pid = e.pointerId; startX = lastX = e.clientX; startPos = pos; lastT = e.timeStamp; speed = 0; moved = false;
  });
  stage.addEventListener("pointermove", (e) => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - startX;
    if (!moved && Math.abs(dx) < 6) return;
    if (!moved) { moved = dragging = true; stage!.classList.add("is-dragging"); try { stage!.setPointerCapture(pid); } catch { /* not capturable */ } }
    const dtm = Math.max(e.timeStamp - lastT, 1);
    speed = speed * 0.6 + ((e.clientX - lastX) / dtm) * 0.4;
    lastX = e.clientX; lastT = e.timeStamp;
    pos = startPos - dx / step; kick();
  });
  const release = (e: PointerEvent) => {
    if (e.pointerId !== pid) return;
    pid = -1;
    if (!dragging) return;
    dragging = false; stage!.classList.remove("is-dragging");
    vel = Math.max(-6, Math.min(6, (-speed * 1000) / step));
    const pulled = pos - startPos; // a pull past 15% of a card commits to the next one; a flick carries at most one card further
    target = Math.round(pos + (Math.abs(pulled) > 0.15 ? Math.sign(pulled) * 0.35 : 0) + Math.max(-1, Math.min(1, vel * 0.22)));
    syncMedia(); kick();
  };
  stage.addEventListener("pointerup", release);
  stage.addEventListener("pointercancel", release);
  stage.addEventListener("click", (e) => {
    const card = (e.target as HTMLElement).closest<HTMLAnchorElement>(".rz-hx-card");
    if (moved) { e.preventDefault(); moved = false; return; }
    if (!card) return;
    const o = Math.round(wrap(cards.indexOf(card) - target));
    if (o !== 0) { e.preventDefault(); go(o); } // a side card comes to the centre first; the centre card opens its case study
  }, true);
  // Sideways wheel or trackpad swipe moves the carousel; an up/down scroll is left to the page.
  let wheelEnd = 0;
  stage.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    pos += e.deltaX / step; vel = 0; target = pos; dragging = true; kick();
    clearTimeout(wheelEnd);
    wheelEnd = window.setTimeout(() => { dragging = false; target = Math.round(pos); syncMedia(); kick(); }, 120);
  }, { passive: false });
  stage.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
    if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
  });
  stage.addEventListener("pointerenter", () => { hover = true; });
  stage.addEventListener("pointerleave", () => { hover = false; });
  stage.querySelector("[data-hx-prev]")!.addEventListener("click", () => go(-1));
  stage.querySelector("[data-hx-next]")!.addEventListener("click", () => go(1));
  toggle.addEventListener("click", () => {
    playing = !playing;
    toggle.setAttribute("aria-label", playing ? "Pause" : "Play");
    toggle.setAttribute("aria-pressed", String(!playing));
    syncMedia(); kick();
  });
  if (!playing) { toggle.setAttribute("aria-label", "Play"); toggle.setAttribute("aria-pressed", "true"); }

  document.addEventListener("visibilitychange", () => { syncMedia(); kick(); });
  if (typeof ResizeObserver !== "undefined") new ResizeObserver(() => { measure(); kick(); }).observe(stage);
  else window.addEventListener("resize", () => { measure(); kick(); });
  if (typeof IntersectionObserver !== "undefined") new IntersectionObserver((es) => { inView = es[es.length - 1].isIntersecting; syncMedia(); kick(); }, { threshold: 0.1 }).observe(stage);
  else inView = true;

  stage.classList.add("is-ready");
  measure(); setActive(0); layout(); syncMedia(); kick();

  // WebGL only where it will run well: not on low-power devices, not with reduced motion.
  const capable = force === "gl" || (force !== "css" && !reduced && (navigator.hardwareConcurrency || 8) > 4);
  if (!capable) return;
  const start = () => import("./hero-gl").then((m) => {
    const made = m.createHeroGL(canvas, slides.map((s) => ({ img: s.img, get video() { return s.video; }, kenBurns: s.kenBurns })));
    if (!made) return;
    gl = made; gl.resize(stageW, stageH); kick();
  }).catch(() => { /* the CSS carousel stays */ });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); dropGL(); kick(); });
  canvas.addEventListener("webglcontextrestored", () => { if (!gl) start(); });
  if ("requestIdleCallback" in window) (window as any).requestIdleCallback(start, { timeout: 1200 }); else setTimeout(start, 200);
}
