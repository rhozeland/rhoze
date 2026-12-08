/** React face of the shared loop helper in public/rz-fx.js: same markup, and that script drives playback
 *  (lazy start in view, pause off-screen, hover mode, poster only under reduced motion). */
export const LOOPS = ["rz-vocal-session", "rz-shoot-bts", "rz-dance-studio", "rz-studio-night", "rz-brand-shoot"] as const;
export type LoopName = (typeof LOOPS)[number];

/** Stable loop for a given key, so a project without a cover always gets the same clip. */
export function loopFor(key: string): LoopName {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return LOOPS[h % LOOPS.length];
}

export default function LoopVideo({ name, mode = "view", label, className = "" }: { name: LoopName; mode?: "view" | "hover"; label?: string; className?: string }) {
  const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const auto = mode === "view" && !reduce; // the shared script switches preload to "metadata" once the clip is in view
  return (
    <video className={`rz-loop ${className}`} data-rz-loop={mode} autoPlay={auto} muted loop playsInline preload="none"
      poster={`/media/${name}-poster.jpg`} src={`/media/${name}.mp4`} aria-label={label} aria-hidden={label ? undefined : true} tabIndex={-1} disablePictureInPicture />
  );
}
