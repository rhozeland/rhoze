import { publicArtists } from "@/lib/hidden-public";
// Case-study data helpers for /project/:slug. Facts come only from public/case-studies.json and the archive.
/** Old project links that now live on one combined page. */
export const PROJECT_SLUG_ALIASES: Record<string, string> = {
  "flvmeland-2": "flvmeland",
  "flvmeland-3": "flvmeland",
  // Telephone and Who Runs The World II are one Runner's Club case.
  "telephone-runner-s-club": "runners-club",
  "who-runs-the-world-ii-runner-s-club": "runners-club",
  // Old addresses that named a person who is off the public site.
  "fus-rhozeland-indolestic-straightdizzy-roosevelth-marv": "fus",
  "iceland-pickups-yeriim-straightdizzy-indolestic": "iceland-pickups",
  "iceland-pickups-yeriim-straightdizzy": "iceland-pickups",
  // The old address named a person who is off the public site.
  "server-incognito-indolestic": "server-incognito",
  "angry-mortgage-podcast-indolestic-marv": "podcast",
  "collection-2-straightdizzy-indolestic": "discover",
  "89-32-rhozeland-roosevelth-straightdizzy-indolestic": "podcast",
};

/** Old addresses that still name a person who is off the public site. */
export function publicSlugRedirect(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  const raw = parts.find((part) => /indolestic/i.test(decodeURIComponent(part)));
  if (!raw) return null;
  const slug = decodeURIComponent(raw).toLowerCase();
  const mapped = PROJECT_SLUG_ALIASES[slug];
  if (mapped === "podcast") return "/podcast";
  if (mapped === "discover") return "/discover.html";
  if (mapped) return pathname.replace(raw, mapped);
  return "/discover.html";
}
/** These project addresses now send people to the work page. */
export const PROJECTS_GONE = new Set([
  "the-mask-ooak",
  "saint-flair-west-ooak",
  "true-north-transparency-true-north-transparency",
  // The Catacombs session page was removed. Old links open Discover instead of an empty project.
  "the-catacombs",
  // Saunoa branding and the meat-shop case stay off the public site.
  "saunoa",
  "toronto-wholesale-meats",
]);
export type BunnyClip = { title: string; bunnyId: string; orientation: "landscape" | "portrait"; poster?: string };
export type CaseChapter = {
  title: string;
  date: string;
  note?: string;
  photos: string[];
  films?: { src?: string; poster: string; label: string; ratio?: string }[];
  /** Bunny films for this shoot. Same player as the Rising Phoenix page. */
  clips?: BunnyClip[];
};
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
  /** Folder under /galleries, when the slug and the photo set use different names. */
  gallery?: string;
  /** Official embed for a music page (Spotify, Apple Music, or YouTube). */
  embed?: string;
  /** Verified Luma or Eventbrite page. */
  eventUrl?: string;
  /** Work filter: music, commercial, or event. */
  category?: "music" | "commercial" | "event";
  /** Short looping preview used on cards and the home carousel. */
  clip?: string;
  /** Extra stills that are not in /galleries (native-ratio bands included). */
  stills?: string[];
  /** False keeps a real case off the homepage flagship row. It still has a project page. */
  home?: boolean;
  /** Archive pages stay a short brief. Full cases add timeline, credits and results. */
  short?: boolean;
  timeline?: { date: string; event: string }[];
  /** One block per real shoot. Photos and films only. No text timeline. */
  chapters?: CaseChapter[];
  /** White-background product photos. They sit in their own grid, never as the cover. */
  packshots?: string[];
  /** A promo clip that belongs in Process, not in the main film. */
  promo?: { src: string; poster: string; label: string };
  people?: { role: string; name: string }[];
  facts?: { metric: string; value: string }[];
  interviews?: string[];
  /** Bunny clips. The section stays hidden until a row has a bunnyId. Portrait films use a 9:16 card. */
  interviewMedia?: { title: string; bunnyId: string; orientation: "landscape" | "portrait"; poster?: string; line?: string; focus?: string; crop?: { x: number; y: number; w: number; h: number; imgW: number; imgH: number } }[];
  /** Live films from the same Bunny library. Same card as an interview. */
  liveMedia?: { title: string; bunnyId: string; orientation: "landscape" | "portrait"; poster?: string; line?: string; focus?: string }[];
  /** Optional behind-the-scenes films, same player. */
  btsMedia?: BunnyClip[];
  /** Extra films on the page, such as a cleared interview edit. */
  films?: { src: string; label: string }[];
  /** Extra official links, such as Apple Music beside a Spotify player. */
  links?: { label: string; href: string }[];  /** Full date line as the owner wrote it, e.g. "Dec 8, 2023". */
  date?: string; venue?: string;
  /** ISO date used only to order the Work grid, newest first. */
  sort?: string;
  /** True when `video` is a short silent loop: it plays muted on a loop instead of behind a play button. */
  loop?: boolean;
  /** Public event pages (Luma, Eventbrite). Opened in a new tab. */
  eventLinks?: { label: string; href: string }[];
};
export type MoreCovered = { title: string; date?: string; venue?: string; href?: string };
export const WORK_CATEGORIES = ["Commercials", "Films", "Events & Experiences"] as const;
/** Stored case-study keys and the old film label all land on the same public filter. */
function workCategory(value?: string) {
  const key = String(value || "").trim().toLowerCase();
  if (key === "films" || key === "music" || /music\s*videos?/.test(key)) return "Films";
  if (key === "commercials" || key === "commercial") return "Commercials";
  if (key.includes("event")) return "Events & Experiences";
  return String(value || "");
}
/** Work grid rows for one filter ("All" or a category), newest first. */
export function filterWork<T extends { category?: string; sort?: string }>(rows: T[], filter: string): T[] {
  return rows.filter((r) => filter === "All" || workCategory(r.category) === filter).sort((a, b) => String(b.sort || "").localeCompare(String(a.sort || "")));
}
/** The clip a Work card plays on hover: its landscape clip, or its own loop. Nothing when the project has neither. */
export const hoverClip = (c: { clip?: string; video?: string; loop?: boolean }): string => c.clip || (c.loop && c.video) || "";
/** Only http(s) event links are ever rendered. */
export const eventLinksOf = (c?: { eventLinks?: { label: string; href: string }[] } | null) => (c?.eventLinks || []).filter((l) => l && /^https:\/\//.test(l.href) && l.label);
/** YouTube view counts checked 15 Dec 2026. Label them "YouTube views". No other numbers. */
export const YOUTUBE_VIEWS: Record<string, number> = {
  "just-call-me-ess-b": 168560,
  "we-the-ones-monee-fingaz-1cuzzmn": 167272,
  "sefra-cozal": 101029,
  "holy-water-cozal": 60087,
  // Smaller verified counts from the Dec 15 2026 case file. Same label, no invented figures.
  "mansa-musa-monee-fingaz": 478,
  "feel-like-a-superhero-monee-fingaz": 193,
};
export const viewsLabel = (n: number) => `${n.toLocaleString("en-CA")} YouTube views`;
/** A barred credit stays off these pages. Ooak is a real project now, so the name stays. */
const CREDIT_PAGES = new Set(["sefra-cozal", "fus"]);
export const visibleCredit = (name: string) => !/indol[eé]stic/i.test(name);
/** Project-page sentences: drop a barred credit, never call a film by the banned name, and never call Rhozeland a studio on FUS. */
export function houseCopy(slug: string, text: string): string {
  let s = String(text || "");
  if (CREDIT_PAGES.has(slug)) s = s.replace(/,?\s*indol[eé]stic/gi, "").replace(/indol[eé]stic,?\s*/gi, "");
  // The banned name is matched without writing it out, so the shipped page never contains that phrase.
  s = s.replace(/\bmusic[ -]videos?\b/gi, (hit) => (/videos/i.test(hit) ? "films" : "film"));
  s = s.replace(/"Just Call Me" is the official film by Ess B/g, "\"Just Call Me\" is Ess B's official film");
  if (slug === "fus" || slug.includes("fus-")) s = s.replace(/\bstudio\b/gi, "content house");
  return s.replace(/\s{2,}/g, " ").replace(/\s+([,.;])/g, "$1").trim();
}
/** Inline players for music pages, including archive entries that are not full case studies. */
export const MUSIC_EMBEDS: Record<string, string> = {
  "1998-julzmadethisone": "https://open.spotify.com/embed/album/11nuL3YFvOwkKS6Zm6CpS4",
  "figure-it-out-mee-ch": "https://embed.music.apple.com/ca/album/figure-it-out-single/1750641530",
  "sefra-cozal": "https://www.youtube.com/embed/WLpDRh8JsxY",
  "angels-in-the-snow-cozal": "https://www.youtube.com/embed/VgO4GVnQhhI",
  "perfection-monee-fingaz-1cuzzmn": "https://www.youtube.com/embed/QBHdCtYxSLM",
  "holy-water-cozal": "https://www.youtube.com/embed/VPLyATcs7fE",
  "mansa-musa-monee-fingaz": "https://www.youtube.com/embed/w9dYE595cBw",
  "bombaaa-monee-fingaz-1cuzzmn": "https://www.youtube.com/embed/QSFF9jI8f4g",
  "feel-like-a-superhero-monee-fingaz": "https://www.youtube.com/embed/_4FotFv6VWc",
  "iceland-pickups": "https://www.youtube.com/embed/cQ7W37Qznl4",
};
/** Optional cover shown beside a music player. No podcast covers (owner ruling). */
export const MUSIC_NOTES: Record<string, { image: string; label: string }> = {
};
/** Only the three official music hosts, and only their embed paths. */
export function safeEmbed(url?: string | null): string {
  try {
    const u = new URL(String(url || ""));
    if (u.protocol !== "https:") return "";
    const host = u.hostname;
    if (host === "open.spotify.com" && u.pathname.startsWith("/embed/")) return u.toString();
    if (host === "embed.music.apple.com") return u.toString();
    if ((host === "www.youtube.com" || host === "www.youtube-nocookie.com") && u.pathname.startsWith("/embed/")) return u.toString();
  } catch { /* not a URL */ }
  return "";
}
/** Verified event pages only. */
export function safeEventUrl(url?: string | null): string {
  try {
    const u = new URL(String(url || ""));
    if (u.protocol !== "https:") return "";
    if (/^(?:www\.)?(?:luma\.com|lu\.ma|eventbrite\.ca|eventbrite\.com)$/.test(u.hostname)) return u.toString();
  } catch { /* not a URL */ }
  return "";
}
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
/** Cover candidates: our picture, then YouTube's large still, then the smaller one if the large file 404s. */
export function coverChain(youtube?: string, cover?: string | null): string[] {
  const id = youtube || "";
  return [cover || "", id && `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`, id && `https://i.ytimg.com/vi/${id}/hqdefault.jpg`].filter(Boolean) as string[];
}
const norm = (s: string) => s.normalize("NFC").trim().toLowerCase();
export const artistsOf = (artist?: string) => publicArtists(artist);
/** Other archive entries that share an artist with this project. */
export function moreFrom<T extends { slug: string; artist: string }>(rows: T[], slug: string, names: string[]): T[] {
  const want = new Set(names.map(norm).filter(Boolean));
  return rows.filter((r) => r.slug !== slug && artistsOf(r.artist).some((n) => want.has(norm(n))));
}
