// Broad public work buckets. A piece can sit in more than one, so a film is
// not forced out of Videos and a podcast is never labeled a film.
export type WorkBits = {
  title?: string;
  category?: string;
  discipline?: string[];
  tag?: string;
  kind?: string;
};

export type WorkBucket = "videos" | "experiences" | "design" | "music";

const text = (v: unknown) => String(v || "").trim();

export function workLabel(item: WorkBits = {}): string {
  const disc = (item.discipline || []).map((s) => text(s)).filter(Boolean);
  const blob = [item.title, item.category, item.tag, item.kind, ...disc].join(" ").toLowerCase();
  // A stored film-category label must never reach the screen under that old name.
  const shown = (s: string) => (/music\s*video|musicvideo/i.test(s) ? "Music" : s);
  if (blob.includes("podcast")) return "Podcast";
  if (disc[0]) return shown(disc[0]);
  const tag = text(item.tag);
  if (tag && !/^project$/i.test(tag)) return shown(tag);
  const kind = text(item.kind).toLowerCase();
  if (kind.includes("event")) return "Event";
  if (kind.includes("music")) return "Music";
  if (kind === "photography") return "Photography";
  if (kind.includes("artwork")) return "Artwork";
  if (kind === "release") return "Release";
  if (kind === "brand") return "Brand film";
  return tag;
}

export function workBuckets(item: WorkBits = {}): WorkBucket[] {
  const label = workLabel(item).toLowerCase();
  const kind = text(item.kind).toLowerCase();
  const cat = text(item.category).toLowerCase();
  const blob = [label, cat, text(item.tag), kind, ...(item.discipline || []), text(item.title)].join(" ").toLowerCase();
  const out: WorkBucket[] = [];
  const add = (b: WorkBucket) => { if (!out.includes(b)) out.push(b); };
  const podcast = blob.includes("podcast");
  if (podcast || /\bmusic\b|film|promo reel|\breel\b|commercial|brand film|\bfilm\b|visualizer|documentary|web series|sizzle|\bvideo\b/.test(blob)) add("videos");
  if (cat === "event" || /\bevent\b|experience|live performance/.test(blob)) add("experiences");
  if (/rebrand|artwork|photography|\bdesign\b|development/.test(blob) || kind.includes("artwork") || kind === "photography") add("design");
  if (!podcast && !/promo reel|\breel\b/.test(blob) && /\bmusic\b|full release|\bsingle\b|\balbum\b|\bep\b|song & artwork|\brelease\b/.test(blob)) add("music");
  if (!podcast && cat === "music" && !/promo reel|\breel\b|podcast/.test(blob)) add("music");
  if (cat === "commercial" || /commercial|brand film/.test(blob)) add("videos");
  if (kind === "brand") {
    if (cat.includes("development") || /rebrand|design/.test(blob)) add("design");
    else add("videos");
  }
  if ((kind === "music" || kind.includes("music-video")) && !podcast) { add("videos"); add("music"); }
  if (kind.includes("event")) add("experiences");
  if (kind === "photography" || kind.includes("artwork")) add("design");
  if (kind === "release" || kind.includes("release")) {
    add("music");
    if (cat.includes("visual") && !podcast) add("videos");
  }
  if (cat.includes("visual") && !podcast && !kind.includes("event") && kind !== "photography" && !kind.includes("artwork")) add("videos");
  return out;
}
