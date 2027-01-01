import { supabase } from "@/integrations/supabase/client";

export const CONTENT_DAY_BUCKET = "content-day-media";
const SIGNED_TTL = 60 * 60;

export function mediaObjectPath(src: string): string | null {
  const value = src.trim();
  if (!value || value.startsWith("/") || value.startsWith("blob:") || value.startsWith("data:")) return null;
  const marker = "/storage/v1/object/";
  const at = value.indexOf(marker);
  if (at >= 0) {
    const rest = value.slice(at + marker.length).replace(/^(public|sign|authenticated)\//, "");
    if (!rest.startsWith(`${CONTENT_DAY_BUCKET}/`)) return null;
    return decodeURIComponent(rest.slice(CONTENT_DAY_BUCKET.length + 1).split("?")[0]);
  }
  if (/^https?:\/\//i.test(value)) return null;
  return value.replace(new RegExp(`^${CONTENT_DAY_BUCKET}/`), "");
}

export async function signMediaUrls(sources: string[]): Promise<string[]> {
  const paths = sources.map((src) => mediaObjectPath(src));
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (!unique.length) return sources;
  const { data, error } = await supabase.storage.from(CONTENT_DAY_BUCKET).createSignedUrls(unique, SIGNED_TTL);
  if (error || !data) return sources.map((src, index) => (paths[index] ? "" : src));
  const signed = new Map(data.map((row) => [row.path, row.signedUrl || ""]));
  return sources.map((src, index) => {
    const path = paths[index];
    if (!path) return src;
    return signed.get(path) || "";
  });
}

export async function signMediaUrl(src: string | null | undefined): Promise<string> {
  if (!src) return "";
  const [signed] = await signMediaUrls([src]);
  return signed;
}
