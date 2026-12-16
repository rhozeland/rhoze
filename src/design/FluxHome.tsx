import { useLayoutEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { createPortal } from "react-dom";
import { AccentGradientBackground } from "./AccentGradientBackground";
import { GlassNav, type GlassNavItem } from "./GlassNav";
import { SpringCard } from "./SpringCard";
import { bindSpringLift, bindSpringPress } from "./bindSpring";

// Keeps an existing node (the picture and the words) inside the spring card.
function Keep({ node }: { node: HTMLElement }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (ref.current && node.parentElement !== ref.current) ref.current.appendChild(node);
  }, [node]);
  return <div ref={ref} className="flux-slot" />;
}

function wrapCards(selector: string) {
  document.querySelectorAll<HTMLElement>(selector).forEach((el) => {
    if (el.closest(".flux-spring-host")) return;
    const host = document.createElement("div");
    host.className = "flux-spring-host";
    el.replaceWith(host);
    createRoot(host).render(
      <SpringCard glass={false}>
        <Keep node={el} />
      </SpringCard>,
    );
  });
}

function wearGlassNav() {
  if (document.querySelector("nav.flux-nav")) return;
  const pill = document.querySelector<HTMLElement>("header.rz-hd .rz-hd-pill");
  if (!pill) return;
  const items: GlassNavItem[] = [...pill.querySelectorAll("a")].map((a) => ({
    href: a.getAttribute("href") || "/",
    label: (a.querySelector(".rz-nav-label")?.textContent || "").trim(),
    current: a.getAttribute("aria-current") === "page",
    iconHtml: a.querySelector("svg")?.outerHTML || "",
  }));
  if (!items.length) return;
  const host = document.createElement("div");
  host.className = "flux-nav-host";
  host.style.display = "contents";
  pill.replaceWith(host);
  createRoot(host).render(<GlassNav items={items} />);
}

// Homepage only. Paints the field, turns the shared bar into glass, and springs the still cards.
export function FluxHome() {
  useLayoutEffect(() => {
    document.documentElement.classList.add("rz-flux-home");
    let mo: MutationObserver | null = null;
    if (document.querySelector("header.rz-hd")) wearGlassNav();
    else {
      mo = new MutationObserver(() => {
        if (!document.querySelector("header.rz-hd")) return;
        wearGlassNav();
        mo?.disconnect();
      });
      mo.observe(document.body, { childList: true, subtree: true });
    }
    // Still cards keep their pictures. The spring frame is only the lift.
    wrapCards(".rz-plain-row > a");
    wrapCards(".rz-picks-grid > a");
    wrapCards(".rz-house-grid > article");
    const lift = bindSpringLift(document, ".rz-case, .rz-duo-card");
    const press = bindSpringPress(document, "a.rz-pill, a.rz-cta");
    return () => {
      document.documentElement.classList.remove("rz-flux-home");
      mo?.disconnect();
      lift();
      press();
    };
  }, []);
  return createPortal(<AccentGradientBackground />, document.body);
}
