// Case-study data helpers for /project/:slug. Facts come only from public/case-studies.json and the archive.
export type CaseStudy = {
  slug: string; title: string; client: string; year?: string; released?: string; discipline?: string[];
  palette?: { name: string; stops: string[] }; cover?: string | null; youtube?: string; instagram?: string; /** The project's own video file, used when there is no YouTube id. */ video?: string;
  role?: string; deliverables?: string[]; brief?: string; approach?: string; outcome?: string;
  versions?: { label: string; note?: string }[]; bts?: string[]; process?: string[];
  /** Real process footage, step by step. Reusable on any case study. */
  bts_media?: BtsStep[];
  /** Shape of the main media, e.g. "9/16" for a vertical piece. Landscape when missing. */
  ratio?: string;
  /** Real RhozeOS record for this project. Leave out unless the values exist on-chain. */
  rhozeos?: RhozeosRecord;
};
export type RhozeosRecord = { mint?: string; signature?: string; network?: string; pitchUrl?: string };
export type RhozeosStamp = { mint: string; signature: string; network: string; pitchUrl: string; explorerUrl: string };
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]+$/;
const isMint = (v: unknown): v is string => typeof v === "string" && v.length >= 32 && v.length <= 44 && BASE58.test(v);
const isSignature = (v: unknown): v is string => typeof v === "string" && v.length >= 64 && v.length <= 88 && BASE58.test(v);
/** A stamp only when the record carries a well-formed mint or signature; anything else means "not on RhozeOS yet". */
export function rhozeosStamp(record: RhozeosRecord | null | undefined, appBase: string): RhozeosStamp | null {
  const mint = isMint(record?.mint) ? record.mint : "";
  const signature = isSignature(record?.signature) ? record.signature : "";
  if (!mint && !signature) return null;
  const base = appBase.replace(/\/+$/, "");
  const network = String(record?.network || "Solana").trim() || "Solana";
  const cluster = /devnet/i.test(network) ? "?cluster=devnet" : "";
  const given = String(record?.pitchUrl || "");
  return {
    mint, signature, network,
    pitchUrl: given === base || given.startsWith(base + "/") ? given : base + "/pitch",
    explorerUrl: (mint ? `https://explorer.solana.com/address/${mint}` : `https://explorer.solana.com/tx/${signature}`) + cluster,
  };
}
export const shortKey = (v: string) => (v.length > 10 ? `${v.slice(0, 4)}…${v.slice(-4)}` : v);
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
