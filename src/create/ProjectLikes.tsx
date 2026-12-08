import { visiblePublic } from "@/lib/hidden-public";
import { useEffect, useState } from "react";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import AuthModal from "./AuthModal";
import "./project-likes.css";

export function ProjectHeart({ releaseId }: { releaseId: string }) {
  const [liked, setLiked] = useState(false);
  const [own, setOwn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [auth, setAuth] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { if (alive) { setLiked(false); setOwn(false); } return; }
      const [like, rel] = await Promise.all([
        supabase.from("project_likes").select("release_id").eq("user_id", session.user.id).eq("release_id", releaseId).maybeSingle(),
        supabase.from("releases").select("user_id").eq("id", releaseId).maybeSingle(),
      ]);
      if (alive) { setLiked(!!like.data); setOwn(!!rel.data?.user_id && rel.data.user_id === session.user.id); }
    };
    load();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => { setTimeout(load, 0); });
    window.addEventListener("focus", load);
    return () => { alive = false; subscription.unsubscribe(); window.removeEventListener("focus", load); };
  }, [releaseId]);
  const toggle = async () => {
    setBusy(true); setError("");
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setAuth(true); return; }
      const result = liked
        ? await supabase.from("project_likes").delete().eq("user_id", session.user.id).eq("release_id", releaseId)
        : await supabase.from("project_likes").insert({ user_id: session.user.id, release_id: releaseId });
      if (result.error) setError("Couldn’t save your like. Please try again.");
      else { setLiked(!liked); window.dispatchEvent(new CustomEvent('rhoze:rewards', { detail: { releaseId } })); }
    } catch { setError("Couldn’t save your like. Please try again."); }
    finally { setBusy(false); }
  };
  if (own) return null;
  return <>
    <span className="rz-like-control">
      <Button variant="outline" size="icon" className="rz-project-heart rz-release-share" aria-label={liked ? "Unlike project" : "Like project"} title={liked ? "Unlike project" : "Like project"} aria-pressed={liked} disabled={busy} onClick={toggle}><Heart size={16} /></Button>
      {error && <span className="rz-like-error" role="alert">{error}</span>}
    </span>
    {auth && <AuthModal action="" intro="Sign in to like this project." redirectTo={location.href} onClose={() => setAuth(false)} onDone={() => { setAuth(false); toggle(); }} />}
  </>;
}

function LikedCover({ url, title }: { url: string; title: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let alive = true; let blobUrl = "";
    fetch(url).then(r => r.blob()).then(blob => {
      blobUrl = URL.createObjectURL(blob.type === "application/octet-stream" ? new Blob([blob], { type: "image/jpeg" }) : blob);
      if (alive) setSrc(blobUrl);
    }).catch(() => {});
    return () => { alive = false; if (blobUrl) URL.revokeObjectURL(blobUrl); };
  }, [url]);
  return src ? <img src={src} alt={`${title} artwork`} loading="lazy" /> : <i>{title}</i>;
}

export function LikedProjects({ userId }: { userId: string }) {
  const [own, setOwn] = useState(false);
  const [isPublic, setPublic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const [prefs, likes, archiveLikes, archive] = await Promise.all([
        supabase.from("project_like_preferences").select("is_public").eq("user_id", userId).maybeSingle(),
        supabase.from("project_likes").select("created_at,releases(id,slug,title,creator_name,cover_url,coin_image)").eq("user_id", userId).order("created_at", { ascending: false }),
        supabase.from("portfolio_project_likes").select("slug,created_at").eq("user_id", userId).eq("liked", true),
        fetch("/portfolio-projects.json").then(r => (r.ok ? r.json() : [])).catch(() => []),
      ]);
      if (!alive) return;
      setOwn(session?.user.id === userId); setPublic(prefs.data?.is_public === true);
      if (prefs.error || likes.error) setError("Couldn’t load liked projects. Please refresh to try again.");
      const entries = new Map(visiblePublic(archive as any[]).map((e: any) => [e.slug, e]));
      const merged = [
        ...(likes.data ?? []).flatMap(l => l.releases ? [{ key: l.releases.id, href: `/release/${l.releases.slug}`, cover: l.releases.cover_url || l.releases.coin_image, creator: l.releases.creator_name, title: l.releases.title, at: l.created_at }] : []),
        ...(archiveLikes.data ?? []).flatMap((l: any) => { const e = entries.get(l.slug); return e ? [{ key: `a-${l.slug}`, href: `/project/${l.slug}`, cover: e.image, creator: e.artist, title: e.title, at: l.created_at }] : []; }),
      ].sort((a, b) => String(b.at).localeCompare(String(a.at)));
      setRows(merged);
    };
    load();
    return () => { alive = false; };
  }, [userId]);
  const changeVisibility = async (value: boolean) => {
    setBusy(true); setError("");
    const { error } = await supabase.from("project_like_preferences").upsert({ user_id: userId, is_public: value });
    if (error) setError("Couldn’t update visibility. Please try again."); else setPublic(value);
    setBusy(false);
  };
  if ((!own && !isPublic) || !rows?.length) return null;
  return <section className="rz-pf-sec" aria-label="Liked projects">
    <div className="rz-liked-heading"><h2>Liked projects</h2>
      {own && <div className="rz-liked-visibility" role="group" aria-label="Liked projects visibility"><span>Visibility</span>
        <div className="rz-liked-toggle">
          <button type="button" aria-pressed={isPublic} disabled={busy} onClick={() => changeVisibility(true)}>Public</button>
          <button type="button" aria-pressed={!isPublic} disabled={busy} onClick={() => changeVisibility(false)}>Private</button>
        </div>
      </div>}
    </div>
    {error && <p role="alert" className="rz-pf-empty">{error}</p>}
    {<div className="rz-feed">{rows.map(r => <a key={r.key} className="rz-feed-card" href={r.href}>
      <span className="rz-feed-cover">{r.cover ? <LikedCover url={r.cover} title={r.title} /> : <i>{r.title}</i>}</span>
      <span className="rz-feed-meta"><small>{r.creator}</small><b>{r.title}</b></span>
    </a>)}</div>}
  </section>;
}