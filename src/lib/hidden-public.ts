/** One shared exclusion list for public lists. Records stay untouched; entries are filtered at render time.
 *  Mirrors window.RZ_HIDDEN_PUBLIC in public/shared.js (hidden-public.test.ts keeps the two in step). */
export const HIDDEN_PUBLIC = ["toronto academy of emc", "toronto-academy-of-emc"];

type Probe = string | null | undefined | { title?: unknown; name?: unknown; slug?: unknown; href?: unknown; artist?: unknown; id?: unknown };

/** True when any name, slug or link matches the list, case-insensitively. */
export function isHiddenPublic(...probes: Probe[]): boolean {
  const text = probes.map((p) => (p && typeof p === "object" ? [p.title, p.name, p.slug, p.href, p.artist, p.id].join(" ") : String(p ?? ""))).join(" ").toLowerCase();
  return HIDDEN_PUBLIC.some((k) => text.includes(k));
}

export const visiblePublic = <T extends Probe>(rows: T[] | null | undefined): T[] => (rows || []).filter((r) => !isHiddenPublic(r));
