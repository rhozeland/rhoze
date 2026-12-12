// Work-with-us brief: validation, reference-link reading and the plain summary the team receives.
// Briefs are stored through the existing public intake path (intake_requests); no payment or account is involved.
import { z } from "zod";
import { PALETTES, youtubeId, type CaseStudy } from "@/create/case-study";

export const WHO = ["artist", "brand"] as const;
export const TYPES = ["Music video", "Release", "Brand content", "Event coverage", "Artist development", "Other"] as const;
export const TIMELINES = ["As soon as possible", "Within a month", "1 to 3 months", "Flexible"] as const;
export const BUDGETS = ["Under 1k", "1-5k", "5-15k", "15k+", "Not sure"] as const;
export const MAX_LINKS = 8, MAX_IMAGES = 6, MAX_REFS = 4, MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const link = z.string().trim().max(500, "That link is too long.").url("Paste a full link starting with https://").refine((u) => /^https?:\/\//i.test(u), "Paste a full link starting with https://");
export const whoSchema = z.object({
  who: z.enum(WHO, { errorMap: () => ({ message: "Choose Artist or Brand." }) }),
  name: z.string().trim().min(1, "Add your name.").max(100, "Keep your name under 100 characters."),
  email: z.string().trim().toLowerCase().max(254, "Use a shorter email address.").email("Enter a valid email address."),
});
export const projectSchema = z.object({
  type: z.enum(TYPES, { errorMap: () => ({ message: "Choose a project type." }) }),
  idea: z.string().trim().min(1, "Describe the idea in one line.").max(200, "Keep the idea to 200 characters."),
  timeline: z.enum(TIMELINES, { errorMap: () => ({ message: "Choose a timeline." }) }),
  budget: z.enum(BUDGETS).optional(),
});
export const moodSchema = z.object({
  palette: z.enum(PALETTES).optional(),
  links: z.array(link).max(MAX_LINKS, `Add up to ${MAX_LINKS} links.`),
  references: z.array(z.string().regex(/^[a-z0-9-]{1,80}$/)).max(MAX_REFS, `Pick up to ${MAX_REFS} references.`),
  images: z.array(z.string().max(300)).max(MAX_IMAGES),
});
export const briefSchema = whoSchema.merge(projectSchema).merge(moodSchema).extend({ ref: z.string().regex(/^[a-z0-9-]{0,80}$/).optional() });
export type Brief = z.infer<typeof briefSchema>;
export type Draft = { who: string; name: string; email: string; type: string; idea: string; timeline: string; budget: string; palette: string; links: string[]; references: string[]; ref: string };
export const EMPTY: Draft = { who: "", name: "", email: "", type: "", idea: "", timeline: "", budget: "", palette: "", links: [], references: [], ref: "" };

/** First message for each field that fails the step's rules. */
export function stepErrors(step: number, d: Draft): Record<string, string> {
  const schema = step === 0 ? whoSchema : step === 1 ? projectSchema : moodSchema;
  const result = schema.safeParse({ ...d, budget: d.budget || undefined, palette: d.palette || undefined, images: [] });
  const out: Record<string, string> = {};
  if (!result.success) for (const issue of result.error.issues) { const key = String(issue.path[0]); if (!out[key]) out[key] = issue.message; }
  return out;
}

export type LinkTile = { url: string; kind: "youtube" | "instagram" | "pinterest" | "link"; label: string; thumb: string };
/** Reads a pasted reference link. Returns null for anything that is not a web link. */
export function readLink(raw: string): LinkTile | null {
  const parsed = link.safeParse(raw);
  if (!parsed.success) return null;
  let host = "";
  try { host = new URL(parsed.data).hostname.replace(/^www\./, ""); } catch { return null; }
  const yt = youtubeId(parsed.data);
  if (yt) return { url: parsed.data, kind: "youtube", label: "YouTube", thumb: `https://i.ytimg.com/vi/${yt}/hqdefault.jpg` };
  if (/(^|\.)instagram\.com$/.test(host)) return { url: parsed.data, kind: "instagram", label: "Instagram", thumb: "" };
  if (/(^|\.)pinterest\.[a-z.]+$|^pin\.it$/.test(host)) return { url: parsed.data, kind: "pinterest", label: "Pinterest", thumb: "" };
  return { url: parsed.data, kind: "link", label: host, thumb: "" };
}

const TYPE_FOR: [RegExp, (typeof TYPES)[number]][] = [[/music video/i, "Music video"], [/event/i, "Event coverage"], [/artist development/i, "Artist development"], [/brand|content|commercial/i, "Brand content"], [/release|single|album|ep/i, "Release"]];
/** Starting point when the visitor arrives from a case study (?ref=slug): its type, palette and itself as a reference. */
export function prefillFrom(study: CaseStudy | undefined, d: Draft): Draft {
  if (!study) return d;
  const type = (study.discipline || []).map((x) => TYPE_FOR.find(([re]) => re.test(x))?.[1]).find(Boolean);
  const palette = String(study.palette?.name || "").toLowerCase();
  return { ...d, ref: study.slug, type: d.type || type || "", palette: d.palette || ((PALETTES as readonly string[]).includes(palette) ? palette : ""), references: d.references.includes(study.slug) ? d.references : [study.slug, ...d.references].slice(0, MAX_REFS) };
}

/** Pitch link for RhozeOS. The brief travels in the query. Email stays on this site. */
export function briefPitchUrl(appBase: string, b: { who: string; name: string; type: string; idea: string; timeline: string; budget?: string; palette?: string; references?: string[]; ref?: string }): string {
  const base = String(appBase || "https://app.rhozeland.com").replace(/\/+$/, "");
  const params = new URLSearchParams();
  params.set("from", "rhozeland");
  params.set("who", b.who === "brand" ? "brand" : "artist");
  params.set("by", b.name.slice(0, 80));
  params.set("t", b.idea.slice(0, 120));
  params.set("type", b.type.slice(0, 60));
  params.set("p", b.idea.slice(0, 140));
  if (b.timeline) params.set("when", b.timeline.slice(0, 40));
  if (b.budget) params.set("budget", b.budget.slice(0, 20));
  if (b.palette) params.set("vibe", b.palette.slice(0, 20));
  if (b.ref) params.set("ref", b.ref.slice(0, 80));
  if (b.references?.length) params.set("like", b.references.slice(0, 4).join(",").slice(0, 200));
  return `${base}/pitch?${params}`;
}

/** Plain-text brief the team reads. Lines with nothing to say are left out. */
export function briefMessage(b: Brief, titles: Record<string, string> = {}): string {
  return [
    `Brief from ${b.name} (${b.who === "brand" ? "Brand" : "Artist"})`,
    `Project: ${b.type}`,
    `Idea: ${b.idea}`,
    `Timeline: ${b.timeline}`,
    b.budget && `Budget: ${b.budget}`,
    b.palette && `Vibe palette: ${b.palette[0].toUpperCase()}${b.palette.slice(1)}`,
    b.references.length && `More like: ${b.references.map((s) => titles[s] || s).join(", ")}`,
    b.links.length && `Reference links:\n${b.links.map((l) => `- ${l}`).join("\n")}`,
    b.images.length && `SmartBoard images: ${b.images.length} attached`,
    b.ref && `Started from: ${titles[b.ref] || b.ref}`,
  ].filter(Boolean).join("\n");
}

/** One question per slide. `part` is the section (1 to 4) shown in the counter; `auto` slides move on once a choice is made. */
export const SLIDES = [
  { key: "who", part: 0, auto: true }, { key: "name", part: 0 }, { key: "email", part: 0 },
  { key: "type", part: 1, auto: true }, { key: "idea", part: 1 }, { key: "timeline", part: 1, auto: true }, { key: "budget", part: 1, auto: true },
  { key: "palette", part: 2, auto: true }, { key: "references", part: 2 }, { key: "links", part: 2 }, { key: "images", part: 2 },
  { key: "review", part: 3 },
] as const;
export type SlideKey = (typeof SLIDES)[number]["key"];
export const REVIEW = SLIDES.length - 1;
export const slideIndex = (key: SlideKey) => SLIDES.findIndex((s) => s.key === key);

/** The message that blocks leaving one slide, if any. Review has no rule of its own. */
export function slideErrors(index: number, d: Draft): Record<string, string> {
  const slide = SLIDES[index];
  if (!slide || slide.key === "review") return {};
  const message = stepErrors(slide.part, d)[slide.key];
  return message ? { [slide.key]: message } : {};
}

/** Where a returning visitor picks up: the saved slide, but never past a question that still needs an answer. */
export function resumeSlide(saved: number, d: Draft): number {
  const wanted = Number.isInteger(saved) ? Math.min(Math.max(saved, 0), REVIEW) : 0;
  for (let i = 0; i < wanted; i++) if (Object.keys(slideErrors(i, d)).length) return i;
  return wanted;
}

/** Reads autosaved progress. Anything malformed falls back to an empty brief on the first slide. */
export function readSaved(raw: string | null): { draft: Draft; slide: number } {
  try {
    const data = JSON.parse(raw || "") as { draft?: Record<string, unknown>; slide?: unknown };
    const src = data && typeof data.draft === "object" && data.draft ? data.draft : {};
    const draft = { ...EMPTY };
    for (const key of Object.keys(EMPTY) as (keyof Draft)[]) {
      const value = src[key];
      if (Array.isArray(EMPTY[key])) { if (Array.isArray(value)) (draft[key] as string[]) = value.filter((v): v is string => typeof v === "string").slice(0, 12); }
      else if (typeof value === "string") (draft[key] as string) = value.slice(0, 500);
    }
    return { draft, slide: resumeSlide(Number(data.slide), draft) };
  } catch { return { draft: { ...EMPTY }, slide: 0 }; }
}
