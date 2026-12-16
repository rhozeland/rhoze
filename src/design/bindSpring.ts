import { animate } from "framer-motion";
import { liftSpring, prefersReducedMotion, pressSpring } from "./springs";

// Springs an existing element the page already drew, so card pictures and copy stay put.
export function bindSpringLift(root: HTMLElement | Document, selector: string) {
  if (prefersReducedMotion()) return () => {};
  let current: HTMLElement | null = null;
  const leave = () => {
    if (!current) return;
    animate(current, { y: 0, scale: 1 }, liftSpring);
    current = null;
  };
  const over = (event: Event) => {
    const el = (event.target as HTMLElement | null)?.closest?.(selector) as HTMLElement | null;
    if (el && !root.contains(el)) return;
    if (el === current) return;
    leave();
    if (!el) return;
    current = el;
    animate(el, { y: -8 }, liftSpring);
  };
  const down = (event: Event) => {
    const el = (event.target as HTMLElement | null)?.closest?.(selector) as HTMLElement | null;
    if (!el || !root.contains(el)) return;
    animate(el, { scale: 0.98 }, pressSpring);
  };
  const up = (event: Event) => {
    const el = (event.target as HTMLElement | null)?.closest?.(selector) as HTMLElement | null;
    if (!el || !root.contains(el)) return;
    animate(el, { scale: 1 }, liftSpring);
  };
  const out = (event: Event) => {
    const el = (event.target as HTMLElement | null)?.closest?.(selector) as HTMLElement | null;
    const next = (event as PointerEvent).relatedTarget as Node | null;
    if (el && next && el.contains(next)) return;
    if (el && el === current) leave();
  };
  root.addEventListener("pointerover", over);
  root.addEventListener("pointerout", out);
  root.addEventListener("pointerdown", down);
  root.addEventListener("pointerup", up);
  root.addEventListener("pointercancel", up);
  return () => {
    root.removeEventListener("pointerover", over);
    root.removeEventListener("pointerout", out);
    root.removeEventListener("pointerdown", down);
    root.removeEventListener("pointerup", up);
    root.removeEventListener("pointercancel", up);
  };
}

// Press-in for the ink buttons. Delegation, so buttons that arrive later still spring.
export function bindSpringPress(root: HTMLElement | Document, selector: string) {
  if (prefersReducedMotion()) return () => {};
  const match = (event: Event) => {
    const el = (event.target as HTMLElement | null)?.closest?.(selector) as HTMLElement | null;
    return el && root.contains(el) ? el : null;
  };
  const enter = (event: Event) => { const el = match(event); if (el) animate(el, { y: -2 }, liftSpring); };
  const leave = (event: Event) => {
    const el = match(event);
    if (!el) return;
    const next = (event as PointerEvent).relatedTarget as Node | null;
    if (next && el.contains(next)) return;
    animate(el, { y: 0, scale: 1 }, liftSpring);
  };
  const down = (event: Event) => { const el = match(event); if (el) animate(el, { scale: 0.96 }, pressSpring); };
  const up = (event: Event) => { const el = match(event); if (el) animate(el, { scale: 1 }, pressSpring); };
  root.addEventListener("pointerover", enter);
  root.addEventListener("pointerout", leave);
  root.addEventListener("pointerdown", down);
  root.addEventListener("pointerup", up);
  root.addEventListener("pointercancel", up);
  return () => {
    root.removeEventListener("pointerover", enter);
    root.removeEventListener("pointerout", leave);
    root.removeEventListener("pointerdown", down);
    root.removeEventListener("pointerup", up);
    root.removeEventListener("pointercancel", up);
  };
}
