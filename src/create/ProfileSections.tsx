import { FolderKanban, Play as PfPlay, Handshake, Briefcase, Heart as PfHeart, Gift as PfGift, Clapperboard, Users as PfUsers, CircleUser } from "lucide-react";
const PF_TAB_ICON: Record<string, any> = { Overview: CircleUser, Projects: FolderKanban, "My submissions": FolderKanban, "Work samples": PfPlay, Collaborations: Handshake, "Currently hiring": Briefcase, "Liked projects": PfHeart, "Rewards balance": PfGift, "Suggested creators": PfUsers, "More creators like this": PfUsers };
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export default function ProfileSections({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [sections, setSections] = useState<string[]>([]);
  const [active, setActive] = useState("Projects");
  // Once the visitor taps a tab, later sections must not steal that choice.
  const picked = useRef(false);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const refresh = () => {
      const nodes = Array.from(element.children).filter(node => node.matches(".rz-pf-sec"));
      const labels = nodes.map(node => node.querySelector("h2")?.childNodes[0]?.textContent?.trim() || "Overview");
      setSections(previous => JSON.stringify(previous) === JSON.stringify(labels) ? previous : labels);
      setActive(previous => {
        // Phone loads used to land on Suggested creators or Rewards when those sections arrived first.
        if (!picked.current && labels.includes("Projects")) return "Projects";
        if (labels.includes(previous)) return previous;
        return labels.includes("Projects") ? "Projects" : labels[0] || "";
      });
    };
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(element, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    for (const node of Array.from(element.children)) {
      if (!(node instanceof HTMLElement) || !node.matches(".rz-pf-sec")) continue;
      const label = node.querySelector("h2")?.childNodes[0]?.textContent?.trim() || "Overview";
      node.hidden = label !== active;
      node.setAttribute("role", "tabpanel");
      node.setAttribute("aria-label", label);
    }
  }, [active, sections]);
  return <div className="rz-profile-sections">
    {sections.length > 1 && <nav className="rz-profile-tabs" aria-label="Profile sections">{sections.map(label => <Button key={label} variant="ghost" aria-pressed={active === label} onClick={() => { picked.current = true; setActive(label); }}>{(() => { const I = PF_TAB_ICON[label]; return I ? <I size={16} aria-hidden /> : null; })()}{label}</Button>)}</nav>}
    <div ref={root} className="rz-profile-panels">{children}</div>
  </div>;
}
