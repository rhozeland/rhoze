// Shop pointer tilt and velocity readout.
// The page ground is the shared light mesh in rz-fx.js, the same field as Start a project.
import { useEffect } from "react";

export default function LiveField({ quiet }: { color: string; quiet: boolean }) {
  useEffect(() => {
    const reduce = quiet || matchMedia("(prefers-reduced-motion: reduce)").matches;
    let energy = 0;
    let kick = 0;
    let pSpeed = 0;
    let mx = 0.5;
    let my = 0.5;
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
    let frame = 0;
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
      paintTilt();
      const vel = document.querySelector<HTMLElement>("[data-vel]");
      if (vel && now - hudT > 90) {
        hudT = now;
        vel.textContent = Math.min(9.99, energy * 5).toFixed(2);
      }
    };
    if (reduce) {
      paintTilt();
      return () => {
        removeEventListener("wheel", onWheel);
        removeEventListener("pointermove", onPointer);
      };
    }
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("wheel", onWheel);
      removeEventListener("pointermove", onPointer);
    };
  }, [quiet]);

  return null;
}
