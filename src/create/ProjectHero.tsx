// Shared top of every public project page: one big rounded media header, then icon pills for real details only.
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import LoopVideo, { loopFor } from "@/components/LoopVideo";
import "./project-paper.css";

/** Media header. Pass the project's own media as children; with none, a Rhozeland studio loop stands in. */
export function ProjectHeroMedia({ children, cover, title, loopKey }: { children?: ReactNode; cover?: string | null; title: string; loopKey: string }) {
  return (
    <div className="rz-ph-media">
      {children || (cover ? <img src={cover} alt={`${title} cover art`} /> : <><LoopVideo name={loopFor(loopKey)} /><span className="rz-ph-note">Rhozeland studio footage</span></>)}
    </div>
  );
}

export type Pill = [LucideIcon, string | false | null | undefined];
/** Unknown details are left out entirely; a pill never shows a blank or placeholder label. */
export function ProjectPills({ pills }: { pills: Pill[] }) {
  const real = pills.filter(([, label]) => typeof label === "string" && label.trim());
  if (!real.length) return null;
  return <ul className="rz-ph-pills" aria-label="Project details">{real.map(([Icon, label]) => <li key={String(label)}><Icon size={18} strokeWidth={1.75} aria-hidden />{label}</li>)}</ul>;
}

const DELIVERED = new Set(["music video", "ep", "album", "single", "song & artwork", "artwork", "reel", "visualizer", "photography", "commercial", "documentary", "art installation", "live performance", "full release", "rebrand"]);
/** Same rule as the Discover cards: only say Completed or Ongoing when the record supports it. */
export function archiveStatus(tag?: string, date?: string): string {
  if (/present|ongoing/i.test(date || "")) return "Ongoing";
  return date && DELIVERED.has(String(tag || "").trim().toLowerCase()) ? "Completed" : "";
}
