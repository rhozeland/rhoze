import { useRef, type PointerEvent, type ReactNode } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from "framer-motion";

const settle = { duration: 0.32, ease: [0.22, 1, 0.36, 1] as const };
const tiltSpring = { stiffness: 280, damping: 26, mass: 0.32 };
const enterSpring = { stiffness: 220, damping: 28, mass: 0.42 };

export function TimelineSpine({ progress }: { progress: MotionValue<number> }) {
  return (
    <div className="tl-spine" aria-hidden="true">
      <motion.span className="tl-spine-fill" style={{ scaleY: progress, transformOrigin: "top center" }} />
    </div>
  );
}

export function RailFill({ progress }: { progress: MotionValue<number> }) {
  return <motion.span style={{ scaleY: progress, transformOrigin: "top center" }} />;
}

/** Quiet entrance: a short fade, with almost no travel, so the story stays still while you read. */
export function Reveal({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      // Start as soon as any edge is on screen, so a heading at the bottom is never left half faded.
      viewport={{ once: true, margin: "0px" }}
      transition={{ ...settle, delay: Math.min(delay, 0.04) }}
    >
      {children}
    </motion.div>
  );
}

/** Gentle scroll-linked drift. Larger ranges read as foreground. */
export function Drift({ children, className, range = 18 }: { children: ReactNode; className?: string; range?: number }) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [range, -range]);
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div ref={ref} className={className} style={{ y }}>
      {children}
    </motion.div>
  );
}

function trackPointer(event: PointerEvent<HTMLDivElement>, px: MotionValue<number>, py: MotionValue<number>) {
  if (event.pointerType !== "mouse") return;
  const box = event.currentTarget.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const nx = (event.clientX - box.left) / box.width - 0.5;
  const ny = (event.clientY - box.top) / box.height - 0.5;
  px.set(nx);
  py.set(ny);
  const el = event.currentTarget;
  el.style.setProperty("--mx", `${((nx + 0.5) * 100).toFixed(1)}%`);
  el.style.setProperty("--my", `${((ny + 0.5) * 100).toFixed(1)}%`);
  el.style.setProperty("--ix", `${(-nx * 10).toFixed(2)}`);
  el.style.setProperty("--iy", `${(-ny * 8).toFixed(2)}`);
}

/**
 * Full-bleed frame with a scroll-linked entrance tilt that locks once settled,
 * plus a pointer tilt that springs back. Shadows, sheen and zoom live in story.css.
 */
export function DepthFrame({
  children,
  className = "",
  gentle = false,
  fill = false,
  role,
}: {
  children: ReactNode;
  className?: string;
  gentle?: boolean;
  fill?: boolean;
  role?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const locked = useRef(false);
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const maxY = gentle ? 5 : 7.5;
  const maxX = gentle ? 5 : 6.5;
  const rotateY = useSpring(useTransform(px, [-0.5, 0.5], [-maxY, maxY]), tiltSpring);
  const rotateX = useSpring(useTransform(py, [-0.5, 0.5], [maxX, -maxX]), tiltSpring);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.98", "start 0.82"] });
  const enter = useTransform(scrollYProgress, (value) => {
    if (locked.current) return 1;
    const next = Math.min(1, Math.max(0, value));
    if (next >= 0.995) locked.current = true;
    return locked.current ? 1 : next;
  });
  const enterSmooth = useSpring(enter, enterSpring);
  const rotateIn = useTransform(enterSmooth, [0, 1], [7, 0]);
  const yIn = useTransform(enterSmooth, [0, 1], [30, 0]);
  const opacity = useTransform(enterSmooth, [0, 1], [0, 1]);
  const scale = useTransform(enterSmooth, [0, 1], [0.972, 1]);
  const rootClass = `tl-depth${fill ? " tl-depth-fill" : ""} ${className}`.trim();

  if (reduce) {
    return (
      <div ref={ref} className={`${rootClass} tl-depth-still`} role={role}>
        {children}
      </div>
    );
  }

  return (
    <div ref={ref} className={rootClass} role={role}>
      <motion.div className="tl-enter" style={{ rotateX: rotateIn, y: yIn, opacity, scale }}>
        <motion.div
          className="tl-tilt"
          style={{ rotateX, rotateY }}
          onPointerMove={(event) => trackPointer(event, px, py)}
          onPointerLeave={(event) => {
            px.set(0);
            py.set(0);
            event.currentTarget.style.setProperty("--ix", "0");
            event.currentTarget.style.setProperty("--iy", "0");
          }}
        >
          <div className="tl-face">
            {children}
            <span className="tl-sheen" aria-hidden="true" />
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
