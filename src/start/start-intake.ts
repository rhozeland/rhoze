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
    b.images.length && `Moodboard images: ${b.images.length} attached`,
    b.ref && `Started from: ${titles[b.ref] || b.ref}`,
  ].filter(Boolean).join("\n");
}
