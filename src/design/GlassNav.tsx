import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { FluxLens } from "./FluxLens";
import { pressSpring, prefersReducedMotion } from "./springs";

export type GlassNavItem = {
  href: string;
  label: string;
  current?: boolean;
  icon?: ReactNode;
  iconHtml?: string;
};

// Frosted link row. The lens springs to the link under the pointer, then rests
// on the current page when the pointer leaves.
export function GlassNav({
  items,
  className,
  label = "Primary",
}: {
  items: GlassNavItem[];
  className?: string;
  label?: string;
}) {
  const current = items.findIndex((item) => item.current);
  const [hover, setHover] = useState<number | null>(null);
  const lensAt = hover ?? (current >= 0 ? current : null);
  const reduced = prefersReducedMotion();

  return (
    <nav
      className={cn("rz-hd-pill flux-nav", className)}
      aria-label={label}
      onMouseLeave={() => setHover(null)}
    >
      <FluxLens index={lensAt} />
      {items.map((item, i) => (
        <motion.a
          key={item.href + item.label}
          className="rz-ib rz-ib-text"
          href={item.href}
          aria-current={item.current ? "page" : undefined}
          onMouseEnter={() => setHover(i)}
          onFocus={() => setHover(i)}
          whileTap={reduced ? undefined : { scale: 0.96 }}
          transition={pressSpring}
        >
          {item.icon}
          {item.iconHtml ? <span className="flux-ico" dangerouslySetInnerHTML={{ __html: item.iconHtml }} /> : null}
          <span className="rz-nav-label">{item.label}</span>
        </motion.a>
      ))}
    </nav>
  );
}
