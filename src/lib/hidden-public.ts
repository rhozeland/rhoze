/** Public exclusion list. Empty since Dec 12 2026: every real project shows in the archive. Kept so a project can be
 *  hidden again in one place. Mirrors window.RZ_HIDDEN_PUBLIC in public/shared.js (hidden-public.test.ts keeps the two in step). */
export const HIDDEN_PUBLIC: string[] = [];
/** Archive-only work: shown in the archive, never in home, hero, flagship or story spots. Mirrors window.RZ_ARCHIVE_ONLY. */
export const ARCHIVE_ONLY = ["toronto academy of emc", "toronto-academy-of-emc", "teelo", "steelo", "indoléstic", "indolestic", "solstalgia"];

type Probe = string | null | undefined | { title?: unknown; name?: unknown; slug?: unknown; href?: unknown; artist?: unknown; id?: unknown; client?: unknown };

const flat = (probes: Probe[]) => probes.map((p) => (p && typeof p === "object" ? [p.title, p.name, p.slug, p.href, p.artist, p.id, p.client].join(" ") : String(p ?? ""))).join(" ").toLowerCase();
/** True when any name, slug or link matches the list, case-insensitively. */
export function isHiddenPublic(...probes: Probe[]): boolean {
  const text = flat(probes);
  return HIDDEN_PUBLIC.some((k) => text.includes(k));
}
export function isArchiveOnly(...probes: Probe[]): boolean {
  const text = flat(probes);
  return ARCHIVE_ONLY.some((k) => text.includes(k));
}

export const visiblePublic = <T extends Probe>(rows: T[] | null | undefined): T[] => (rows || []).filter((r) => !isHiddenPublic(r));
