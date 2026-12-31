import { isTestPublicProfile } from "./public-creators";

/** Public exclusion lists (owner ruling Dec 12 2026): HIDDEN_PUBLIC matches as a substring anywhere in a name, slug or
 *  link; HIDDEN_PUBLIC_EXACT matches a whole slug or id only, so short slugs never hide other work. Mirrors window.RZ_HIDDEN_PUBLIC in public/shared.js (hidden-public.test.ts keeps the two in step). */
export const HIDDEN_PUBLIC: string[] = ["teelo", "steelo", "songwriting camp", "annabelle", "pump.fun", "pumpfun", "1st spliff", "1st-spliff", "toronto academy", "toronto-academy", "toronto emc", "toronto-emc"];
/** Names that never appear in public credits: an entry credited only to them is hidden, and they are dropped from shared credits. Mirrors window.RZ_HIDDEN_NAMES. */
export const HIDDEN_NAMES: string[] = ["indoléstic", "indolestic", "annabelle"];
/** The credited names that may be shown, in order. */
export const publicArtists = (artist?: string | null): string[] => String(artist ?? "").split(",").map((n) => n.trim()).filter((n) => n && !HIDDEN_NAMES.includes(n.toLowerCase()));
export const HIDDEN_PUBLIC_EXACT: string[] = ["d", "lala", "fefe", "jean-collection-1e8a", "winter", "winter-blues", "rhozeland-01de", "rc-runner-s-club", "u-outta-know-young-teelo", "sofina-young-teelo", "photoshoot-young-teelo", "photoshoot-young-teelo-2", "my-love-young-teelo", "angry-mortgage-podcast-indolestic-marv", "who-runs-the-world-runner-s-club", "true-north-transparency-true-north-transparency", "server-incognito-indolestic", "privilege-jevy", "lost-straightdizzy", "collection-2-straightdizzy-indolestic", "89-32-rhozeland-roosevelth-straightdizzy-indolestic", "indo-lelonglegs-indolestic", "hacking-the-tower-indolestic"];
/** Archive-only work: shown in the archive, never in home, hero, flagship or story spots. Mirrors window.RZ_ARCHIVE_ONLY. */
export const ARCHIVE_ONLY = ["toronto academy of emc", "toronto-academy-of-emc", "teelo", "steelo", "indoléstic", "indolestic", "flaundy", "summer daydream", "summer-daydream"];

type Probe = string | null | undefined | { title?: unknown; name?: unknown; slug?: unknown; href?: unknown; artist?: unknown; id?: unknown; client?: unknown };

const flat = (probes: Probe[]) => probes.map((p) => (p && typeof p === "object" ? [p.title, p.name, p.slug, p.href, p.artist, p.id, p.client].join(" ") : String(p ?? ""))).join(" ").toLowerCase();
const lastSegment = (href: unknown) => (typeof href === "string" ? href.split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop() : undefined);
/** True when any name, slug or link matches the list, case-insensitively. */
export function isHiddenPublic(...probes: Probe[]): boolean {
  const text = flat(probes);
  if (HIDDEN_PUBLIC.some((k) => text.includes(k))) return true;
  if (probes.some((p) => !!p && typeof p === "object" && [p.artist, p.name, p.client].some((f) => typeof f === "string" && !!f.trim() && !publicArtists(f).length))) return true;
  return probes.some((p) => !!p && typeof p === "object" && [p.slug, p.id, lastSegment(p.href)].some((v) => typeof v === "string" && HIDDEN_PUBLIC_EXACT.includes(v.toLowerCase())));
}
export function isArchiveOnly(...probes: Probe[]): boolean {
  const text = flat(probes);
  return ARCHIVE_ONLY.some((k) => text.includes(k));
}

export const visiblePublic = <T extends Probe>(rows: T[] | null | undefined): T[] => (rows || []).filter((r) => !isHiddenPublic(r));
/** Placeholder, email-named, test, QA, preview and sample profiles never show in public lists. */
export const isHiddenProfile = (name?: string | null, slug?: string | null): boolean => isTestPublicProfile(name, slug) || HIDDEN_NAMES.includes(String(name || "").trim().toLowerCase());
