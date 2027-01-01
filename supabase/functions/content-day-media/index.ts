// Signs public Content Session photos from the private content-day-media bucket.
// Direct object reads stay owner/team only. Visitors only receive short-lived URLs
// for paths already listed on an active partner space or creator.
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { createClient } from "npm:@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const BUCKET = "content-day-media";
const PATH = /^[a-zA-Z0-9._/-]{1,240}$/;

function objectPath(src: string): string | null {
  const value = src.trim();
  if (!value || value.startsWith("/") || /^https?:\/\//i.test(value)) return null;
  const path = value.replace(new RegExp(`^${BUCKET}/`), "");
  if (!PATH.test(path) || path.includes("..")) return null;
  return path;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json().catch(() => ({}));
    const requested = Array.isArray(body.paths) ? body.paths : [];
    const paths = [...new Set(requested.map((row: unknown) => objectPath(String(row || ""))).filter((row: string | null): row is string => Boolean(row)))].slice(0, 40);
    if (!paths.length) return json({ urls: [] });

    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const [{ data: spots }, { data: creators }] = await Promise.all([
      db.from("content_day_spots").select("photos").eq("active", true),
      db.from("content_day_creators").select("photo_url").eq("active", true),
    ]);
    const allowed = new Set<string>();
    for (const spot of spots || []) {
      for (const photo of spot.photos || []) {
        const path = objectPath(String(photo || ""));
        if (path) allowed.add(path);
      }
    }
    for (const creator of creators || []) {
      const path = objectPath(String(creator.photo_url || ""));
      if (path) allowed.add(path);
    }

    const signable = paths.filter((path) => allowed.has(path));
    const { data, error } = signable.length
      ? await db.storage.from(BUCKET).createSignedUrls(signable, 60 * 60)
      : { data: [], error: null };
    if (error) return json({ error: "server" }, 500);
    return json({
      urls: (data || []).map((row) => ({ path: row.path, signedUrl: row.signedUrl || "" })),
    });
  } catch {
    return json({ error: "server" }, 500);
  }
});
