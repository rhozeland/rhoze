// Atmospheric backdrop from rhozeland.shop live-bg.js.
// Charcoal base (#26282b) with drifting orbs tinted by the active collection color.
// The live homepage sets every collection to #a9c4f5, so the field stays one blue-slate mood
// and still eases if a collection color ever differs. Pointer, wheel and scroll feed the velocity readout.
import { useEffect, useRef } from "react";

const WHITE = [255, 255, 255];
const BLACK = [0, 0, 0];

function parseRgb(color: string) {
  const probe = document.createElement("canvas").getContext("2d");
  if (!probe) return [74, 144, 217];
  probe.fillStyle = "#010203";
  probe.fillStyle = color;
  const v = String(probe.fillStyle);
  if (v[0] === "#") {
    const n = parseInt(v.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = v.match(/[\d.]+/g);
  return m ? m.slice(0, 3).map(Number) : [74, 144, 217];
}

function mix(a: number[], b: number[], t: number) {
  return a.map((v, i) => v + (b[i] - v) * t);
}

function toHsl([r, g, b]: number[]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  let h = 0;
  let s = 0;
  if (mx !== mn) {
    const d = mx - mn;
    s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
    h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h, s, l];
}

function fromHsl([h, s, l]: number[]) {
  const f = (p: number, q: number, t: number) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 0.5) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
}

function shift(c: number[], deg: number) {
  const [h, s, l] = toHsl(c);
  return fromHsl([(h + deg / 360 + 1) % 1, s, l]);
}

function lum(c: number[]) {
  return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
}

function scheme(c0: number[], base: number[]) {
  const c = lum(c0) < 0.35 ? mix(c0, WHITE, 0.5 - lum(c0)) : c0;
  return { base, cols: [c, shift(c, 28), mix(c, BLACK, 0.45), shift(c, -28), mix(c, WHITE, 0.2), c] };
}

export default function LiveField({ color, quiet }: { color: string; quiet: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const colorRef = useRef(color);
  colorRef.current = color;

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const reduce = quiet || matchMedia("(prefers-reduced-motion: reduce)").matches;
    const resize = () => {
      const scale = innerWidth < 820 ? 0.35 : 0.5;
      cv.width = Math.ceil(innerWidth * scale);
      cv.height = Math.ceil(innerHeight * scale);
    };
    resize();
    const base = parseRgb("#26282b");
    let tgt = scheme(parseRgb(colorRef.current), base);
    let cur = { base: tgt.base.slice(), cols: tgt.cols.map((c) => c.slice()) };
    const orbs = Array.from({ length: 6 }, (_, i) => ({
      fx: 0.08 + ((i * 37) % 17) / 100,
      fy: 0.07 + ((i * 53) % 13) / 100,
      ph: i * 1.7,
      ax: 0.26 + ((i * 11) % 9) / 40,
      ay: 0.2 + ((i * 7) % 8) / 36,
      r: 0.34 + ((i * 13) % 10) / 30,
    }));
    let energy = 0;
    let kick = 0;
    let pSpeed = 0;
    let t = 0;
    let mx = 0.5;
    let my = 0.5;
    let mxs = 0.5;
    let mys = 0.5;
    let tx = 0;
    let ty = 0;
    let px = 0;
    let py = 0;
    let lpx: number | null = null;
    let lpy: number | null = null;
    let lastMove = performance.now();
    let lastY = scrollY;
    let last = performance.now();
    let hudT = 0;
    let tick = 0;
    let frame = 0;
    const css = (c: number[]) => `${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])}`;
    const draw = () => {
      const W = cv.width;
      const H = cv.height;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = `rgb(${css(cur.base)})`;
      ctx.fillRect(0, 0, W, H);
      const big = Math.max(W, H);
      const sy = 1 + Math.min(energy, 1.2) * 0.9;
      const sx = 1 + Math.min(pSpeed, 1) * 0.5;
      orbs.forEach((o, i) => {
        const follow = i === 0 ? 0.45 : i === 3 ? 0.18 : 0.06;
        const x = 0.5 + Math.sin(t * o.fx * 6.283 + o.ph) * o.ax + (mxs - 0.5) * follow;
        const y = 0.5 + Math.cos(t * o.fy * 6.283 + o.ph * 1.3) * o.ay + (mys - 0.5) * follow;
        const r = o.r * big * (1 + energy * 0.18);
        ctx.save();
        ctx.translate(x * W, y * H);
        ctx.scale(sx, sy);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
        const col = css(cur.cols[i]);
        g.addColorStop(0, `rgba(${col},${i === 2 ? 0.35 : 0.5})`);
        g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, 6.283);
        ctx.fill();
        ctx.restore();
      });
    };
    const onWheel = (e: WheelEvent) => { kick = Math.min(1.4, kick + Math.abs(e.deltaY) / 500); };
    const onPointer = (e: PointerEvent) => {
      mx = e.clientX / innerWidth;
      my = e.clientY / innerHeight;
      tx = mx * 2 - 1;
      ty = my * 2 - 1;
      const now = performance.now();
      const dt = Math.max(8, now - lastMove);
      lastMove = now;
      if (lpx != null && lpy != null) {
        pSpeed = Math.min(1, pSpeed + (Math.hypot(e.clientX - lpx, e.clientY - lpy) / innerWidth) * 40 / dt * 8);
      }
      lpx = e.clientX;
      lpy = e.clientY;
    };
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("pointermove", onPointer, { passive: true });
    addEventListener("resize", resize);
    const paintTilt = () => {
      const root = document.querySelector<HTMLElement>(".rz-shop2");
      if (!root) return;
      px += (tx - px) * 0.06;
      py += (ty - py) * 0.06;
      root.style.setProperty("--px", px.toFixed(3));
      root.style.setProperty("--py", py.toFixed(3));
    };
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      if (document.hidden) { last = now; return; }
      const dt = Math.min(64, now - last);
      last = now;
      const dy = scrollY - lastY;
      lastY = scrollY;
      const sv = Math.abs(dy) / Math.max(dt, 1) / 2.2;
      const decay = Math.pow(0.92, dt / 16);
      kick *= decay;
      pSpeed *= Math.pow(0.9, dt / 16);
      const inst = Math.min(1.6, sv + kick + pSpeed * 0.6);
      energy += (inst - energy) * (inst > energy ? 0.25 : 0.04);
      t += (dt / 1000) * (0.35 + energy * 2.2);
      mxs += (mx - mxs) * 0.05;
      mys += (my - mys) * 0.05;
      if (++tick % 4 === 0) tgt = scheme(parseRgb(colorRef.current), base);
      cur.base = mix(cur.base, tgt.base, 0.07);
      cur.cols = cur.cols.map((c, i) => mix(c, tgt.cols[i], 0.07));
      draw();
      paintTilt();
      const vel = document.querySelector<HTMLElement>("[data-vel]");
      if (vel && now - hudT > 90) {
        hudT = now;
        vel.textContent = Math.min(9.99, energy * 5).toFixed(2);
      }
    };
    if (reduce) {
      draw();
      const id = window.setInterval(() => {
        tgt = scheme(parseRgb(colorRef.current), base);
        cur = { base: tgt.base.slice(), cols: tgt.cols.map((c) => c.slice()) };
        draw();
      }, 400);
      return () => {
        clearInterval(id);
        removeEventListener("wheel", onWheel);
        removeEventListener("pointermove", onPointer);
        removeEventListener("resize", resize);
      };
    }
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("wheel", onWheel);
      removeEventListener("pointermove", onPointer);
      removeEventListener("resize", resize);
    };
  }, [quiet]);

  return <canvas ref={ref} className="rz-store-live" data-live aria-hidden="true" />;
}
