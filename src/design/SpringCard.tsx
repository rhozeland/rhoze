import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { liftSpring, prefersReducedMotion } from "./springs";

// A card that lifts on hover and presses in on click. The spring is the motion.
export function SpringCard({ className, glass = true, children }: { className?: string; glass?: boolean; children: ReactNode }) {
  const reduced = prefersReducedMotion();
  return (
    <motion.div
      className={cn("flux-spring-card", glass && "flux-glass", className)}
      whileHover={reduced ? undefined : { y: -8 }}
      whileTap={reduced ? undefined : { scale: 0.985 }}
      transition={liftSpring}
    >
      {children}
    </motion.div>
  );
}
