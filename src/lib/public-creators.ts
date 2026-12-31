/** Public creator listings hide test, QA, preview and sample accounts.
 *  The same patterns run in PostgREST filters so those rows never leave the database.
 *  Direct profile URLs and team tools still load the real records. */

/** Query-level PostgREST filters: each pair is [column, ilike pattern] passed to `.not(column, "ilike", pattern)`. */
export const PUBLIC_CREATOR_NOT_ILIKE: [string, string][] = [
  ["display_name", "%preview%"],
  ["display_name", "%(sample)%"],
  ["display_name", "%@%"],
  ["slug", "%preview%"],
  ["slug", "%sample%"],
  ["display_name", "test"],
  ["display_name", "test %"],
  ["display_name", "% test"],
  ["display_name", "% test %"],
  ["display_name", "qa"],
  ["display_name", "qa %"],
  ["display_name", "% qa"],
  ["display_name", "% qa %"],
  ["slug", "test"],
  ["slug", "test-%"],
  ["slug", "%-test"],
  ["slug", "%-test-%"],
  ["slug", "qa"],
  ["slug", "qa-%"],
  ["slug", "%-qa"],
  ["slug", "%-qa-%"],
];

/** REST suffix for static pages that call creator_directory over fetch. Mirrors PUBLIC_CREATOR_NOT_ILIKE. */
export const PUBLIC_CREATOR_REST_FILTER = PUBLIC_CREATOR_NOT_ILIKE
  .map(([column, pattern]) => `&${column}=not.ilike.${encodeURIComponent(pattern)}`)
  .join("");

const TEST_WORD = /(^|[^a-z0-9])(test|qa|preview|sample)([^a-z0-9]|$)/i;

/** True when a name or slug is a test, QA, preview or sample account. */
export function isTestPublicProfile(name?: string | null, slug?: string | null): boolean {
  const label = String(name || "");
  const handle = String(slug || "");
  if (/\(sample\)|@/i.test(label)) return true;
  if (/preview|sample/i.test(label) || /preview|sample/i.test(handle)) return true;
  return TEST_WORD.test(label) || TEST_WORD.test(handle);
}

/** Chain the public listing filters onto a Supabase query. Owner and team reads skip this.
 *  The type parameter is deliberately unconstrained: Supabase's chained builder types are
 *  already deep, and a self-referential `T extends { not: (...) => T }` check makes TypeScript
 *  give up with "Type instantiation is excessively deep" at every call site. The runtime
 *  behaviour is unchanged - the same filters are chained in the same order. */
export function hideTestCreators<T>(query: T): T {
  // Held as `unknown` so no Supabase builder type is ever re-inferred through this loop.
  let next: unknown = query;
  // Each `.not(..., "ilike", ...)` drops matching rows in the database, before the browser sees them.
  for (const [column, pattern] of PUBLIC_CREATOR_NOT_ILIKE) {
    next = (next as { not: (column: string, operator: string, value: string) => unknown }).not(
      column,
      "ilike",
      pattern,
    );
  }
  return next as T;
}
