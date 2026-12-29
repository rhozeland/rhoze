// One avatar for the portal. Photo when we have one, otherwise initials.
import { cn } from "@/lib/utils";

export function initialsFor(name?: string | null) {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return parts.slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("") || "?";
}

export default function PersonAvatar({
  name,
  src,
  size = 32,
  className,
}: {
  name?: string | null;
  src?: string | null;
  size?: number;
  className?: string;
}) {
  const label = name || "Team member";
  return (
    <span
      className={cn("person-avatar", className)}
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) }}
      aria-hidden={!name}
      title={label}
    >
      {src ? <img src={src} alt="" /> : initialsFor(name)}
    </span>
  );
}
