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

async function signedFromBucket(paths: string[]): Promise<Map<string, string> | null> {
  const { data, error } = await supabase.storage.from(CONTENT_DAY_BUCKET).createSignedUrls(paths, SIGNED_TTL);
  if (error || !data?.length) return null;
  const signed = new Map(data.filter((row) => row.signedUrl).map((row) => [row.path || "", row.signedUrl || ""]));
  return signed.size ? signed : null;
}

async function signedFromCatalog(paths: string[]): Promise<Map<string, string> | null> {
  const { data, error } = await supabase.functions.invoke("content-day-media", { body: { paths } });
  if (error || !Array.isArray(data?.urls)) return null;
  const signed = new Map<string, string>(
    data.urls
      .filter((row: { path?: string; signedUrl?: string }) => row.path && row.signedUrl)
      .map((row: { path: string; signedUrl: string }) => [row.path, row.signedUrl]),
  );
  return signed.size ? signed : null;
}

export async function signMediaUrls(sources: string[]): Promise<string[]> {
  const paths = sources.map((src) => mediaObjectPath(src));
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (!unique.length) return sources;
  const signed = (await signedFromBucket(unique)) || (await signedFromCatalog(unique));
  if (!signed) return sources.map((src, index) => (paths[index] ? "" : src));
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
