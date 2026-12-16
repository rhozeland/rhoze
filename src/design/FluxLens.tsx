import { useLayoutEffect, useRef, useState } from "react";
import { motion, useSpring } from "framer-motion";
import { pillSpring, prefersReducedMotion } from "./springs";

// A glass pill that slides with a real spring. It measures its own row,
// so it does not depend on a parent ref being ready in the same commit.
export function FluxLens({ index, selector = "a" }: { index: number | null; selector?: string }) {
  const mark = useRef<HTMLSpanElement>(null);
  const x = useSpring(0, { stiffness: pillSpring.stiffness, damping: pillSpring.damping, mass: pillSpring.mass });
  const width = useSpring(0, { stiffness: pillSpring.stiffness, damping: pillSpring.damping, mass: pillSpring.mass });
  const jumped = useRef(false);
  const [shown, setShown] = useState(false);

  useLayoutEffect(() => {
    const box = mark.current?.parentElement;
    if (!box || index == null) {
      setShown(false);
      jumped.current = false;
      return;
    }
    const el = box.querySelectorAll<HTMLElement>(selector)[index];
    if (!el) return;
    const place = (immediate: boolean) => {
      const left = el.offsetLeft;
      const w = el.offsetWidth;
      if (immediate || prefersReducedMotion()) {
        x.jump(left);
        width.jump(w);
      } else {
        x.set(left);
        width.set(w);
      }
      setShown(true);
    };
    place(!jumped.current);
    jumped.current = true;
    const ro = new ResizeObserver(() => place(true));
    ro.observe(box);
    return () => ro.disconnect();
  }, [index, selector, width, x]);

  return (
    <>
      <span ref={mark} className="flux-lens-mark" aria-hidden />
      {shown && index != null ? <motion.span className="flux-lens" style={{ x, width }} aria-hidden /> : null}
    </>
  );
}
