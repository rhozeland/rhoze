import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import "./flux.css";

type Tag = "div" | "header" | "nav" | "section";

// A frosted slab. The blur, the inner highlight and the hairline rim all live on .flux-glass.
export function GlassSurface({
  as = "div",
  className,
  children,
  ...rest
}: { as?: Tag; className?: string; children?: ReactNode } & HTMLAttributes<HTMLElement>) {
  const Comp = as;
  return <Comp className={cn("flux-glass", className)} {...rest}>{children}</Comp>;
}
