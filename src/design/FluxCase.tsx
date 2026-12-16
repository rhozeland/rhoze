import { useEffect, useState } from "react";
import { bindSpringLift, bindSpringPress } from "./bindSpring";
import { GlassTabs, type GlassTab } from "./GlassTabs";

function readTabs(): GlassTab[] {
  return [...document.querySelectorAll<HTMLAnchorElement>(".rz-cs-index a")].flatMap((a) => {
    const id = (a.getAttribute("href") || "").replace(/^#/, "");
    if (!id) return [];
    const label = [...a.childNodes]
      .filter((node) => node.nodeType === Node.TEXT_NODE)
      .map((node) => node.textContent || "")
      .join("")
      .trim();
    return [{ id, label: label || id }];
  });
}

// Runner's Club only. A glass tab row that follows the sections already on the page.
export function FluxCaseChrome() {
  const [items, setItems] = useState<GlassTab[]>([]);
  const [value, setValue] = useState("");

  useEffect(() => {
    let key = "";
    const pull = () => {
      const next = readTabs();
      const nextKey = next.map((item) => item.id).join("|");
      if (!next.length || nextKey === key) return;
      key = nextKey;
      setItems(next);
      setValue((cur) => (cur && next.some((item) => item.id === cur) ? cur : (location.hash.replace("#", "") || next[0].id)));
    };
    pull();
    const mo = new MutationObserver(pull);
    mo.observe(document.body, { childList: true, subtree: true });
    const lift = bindSpringLift(document, ".rz-cs-gallery button, .rz-cs-more-row a, .rz-cs-chapter-photos li");
    const press = bindSpringPress(document, ".rz-flux a.rz-pill, .rz-flux a.rz-cta");
    return () => {
      mo.disconnect();
      lift();
      press();
    };
  }, []);

  useEffect(() => {
    if (!items.length) return;
    const els = items.map((item) => document.getElementById(item.id)).filter(Boolean) as HTMLElement[];
    if (!els.length || !("IntersectionObserver" in window)) return;
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => seen.set(entry.target.id, entry.isIntersecting));
      const first = els.find((el) => seen.get(el.id));
      if (first) setValue(first.id);
    }, { rootMargin: "-30% 0px -55% 0px" });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [items]);

  if (!items.length) return null;
  return (
    <div className="flux-case-tabs">
      <GlassTabs items={items} value={value} onChange={setValue} />
    </div>
  );
}
