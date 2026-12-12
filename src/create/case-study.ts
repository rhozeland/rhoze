// Case-study data helpers for /project/:slug. Facts come only from public/case-studies.json and the archive.
export type CaseStudy = {
  slug: string; title: string; client: string; year?: string; released?: string; discipline?: string[];
  palette?: { name: string; stops: string[] }; cover?: string | null; youtube?: string; instagram?: string;
  role?: string; deliverables?: string[]; brief?: string; approach?: string; outcome?: string;
  versions?: { label: string; note?: string }[]; bts?: string[]; process?: string[];
  /** Real process footage, step by step. Reusable on any case study. */
  bts_media?: BtsStep[];
};
export type BtsClip = { src: string; poster?: string; ratio?: string; label?: string };
export type BtsStep = { step: string; caption?: string; media: BtsClip[]; link?: { href: string; label: string } };
export const PALETTES = ["ember", "tide", "bloom", "aurora", "gilt", "voltage", "prism", "solar"] as const;
/** Same slug, same palette, on every visit. */
export function paletteFor(slug: string): string {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  return PALETTES[h % PALETTES.length];
}
export function youtubeId(url?: string | null): string {
  const m = String(url || "").match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : "";
}
/** Cover candidates, best first: YouTube max-res, the project's own cover, then YouTube standard (often letterboxed) last. */
export function coverChain(youtube?: string, cover?: string | null): string[] {
  return [youtube && `https://i.ytimg.com/vi/${youtube}/maxresdefault.jpg`, cover || "", youtube && `https://i.ytimg.com/vi/${youtube}/hqdefault.jpg`].filter(Boolean) as string[];
}
const norm = (s: string) => s.normalize("NFC").trim().toLowerCase();
export const artistsOf = (artist?: string) => String(artist || "").split(",").map((n) => n.trim()).filter(Boolean);
/** Other archive entries that share an artist with this project. */
export function moreFrom<T extends { slug: string; artist: string }>(rows: T[], slug: string, names: string[]): T[] {
  const want = new Set(names.map(norm).filter(Boolean));
  return rows.filter((r) => r.slug !== slug && artistsOf(r.artist).some((n) => want.has(norm(n))));
}
