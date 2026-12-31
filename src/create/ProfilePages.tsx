import { visiblePublic } from "@/lib/hidden-public";
import { useEffect, useRef, useState } from "react";
import { Settings, MapPin, Star as StarIcon, Music as MusicIcon, Play as PlayIcon, ArrowUpRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { waitForAuthReady } from "@/integrations/supabase/auth-ready";
import { Shell } from "./shared";
import AuthModal from "./AuthModal";
import { ProfileTools, Lightbox, MoreCreators, embedUrl, LocationFields, COUNTRY_NAMES, SavedShortcut } from "./ProfileExtras";
import CoverEditor from "./CoverEditor";
import { LikedProjects, ProjectHeart } from "./ProjectLikes";
import { SupporterHome } from "./SupporterHome";
import "./supporter.css";
import { ProfileProgress } from "./CreatorPass";
import { ProfileDepth } from "./ProfileDepth";
import ProfileSections from "./ProfileSections";
import { useHandoffs, HandoffBadge } from "./SendToDistribution";
import RhozeosLink from "./RhozeosLink";
import "./profile-alive.css";
export const slugify = (t: string) => (t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const db = supabase as any;
const fromSlug = () => new URLSearchParams(location.search).get("from");
// In-flight profile reads share one promise so Strict Mode and late auth events cannot stampede the same slug.
const inflight = new Map<string, Promise<any>>();
function once<T>(key: string, run: () => Promise<T>) {
  const hit = inflight.get(key);
  if (hit) return hit as Promise<T>;
  const pending = run().finally(() => { inflight.delete(key); });
  inflight.set(key, pending);
  return pending;
}
function ProfileSkeleton() {
  // Paint the profile card immediately so a returning visitor never stares at a blank shell.
  return (
    <div className="rz-pf-skel" aria-busy="true" aria-label="Loading profile">
      <div className="rz-pf-top">
        <div className="rz-skel rz-pf-skel-photo" />
        <div className="rz-pf-id">
          <div className="rz-skel rz-pf-skel-name" />
          <div className="rz-skel" />
          <div className="rz-skel" />
        </div>
      </div>
      <div className="rz-skel" />
      <div className="rz-skel" />
    </div>
  );
}

function ProfileProjects({ projects: unfilteredProjects, owner, initialDrafts }: { projects: any[]; owner: boolean; initialDrafts?: any[] }) {
  const projects = visiblePublic(unfilteredProjects);
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get("drafts") === "1");
  const [drafts, setDrafts] = useState<any[] | undefined>(initialDrafts);
  useEffect(() => {
    if (initialDrafts) setDrafts(initialDrafts);
  }, [initialDrafts]);
  useEffect(() => {
    if (!owner || drafts !== undefined) return;
    supabase.rpc("my_releases").then(({ data }) => setDrafts((data || []).filter(r => r.status !== "published" && r.status !== "archived")));
  }, [owner, drafts]);
  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next && drafts === undefined) {
      const { data } = await (supabase.rpc as any)("my_releases");
      setDrafts(((data ?? []) as any[]).filter((r) => r.status !== "published" && r.status !== "archived"));
    }
  };
  // Always mount Projects so the profile can open on that tab, even with an empty list.
  return (
    <section className="rz-pf-sec">
      <h2>Projects
        {owner && !!drafts?.length && <button type="button" className={`rz-drafts-link${open ? " on" : ""}`} onClick={toggle} aria-expanded={open} title="See your drafts">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="14" height="14" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          Drafts
        </button>}
      </h2>
      {owner && new URLSearchParams(location.search).get("saved") === "1" && <p className="rz-note" role="status">Draft saved to your profile · only you can see it.</p>}
      {owner && (open || !projects.length) && !!drafts?.length && (
        <div className="rz-drafts-list">
          {drafts?.map((d) => (
            <a key={d.id} className="rz-drafts-row" href={`/workspace/${d.id}`}>
              <b>{d.title || "Untitled project"}</b>
              <small>Updated {new Date(d.updated_at).toLocaleDateString("en-CA", { month: "short", day: "numeric" })} · Keep editing →</small>
            </a>
          ))}
        </div>
      )}
      <ProjectGrid rels={projects} />
      {!projects.length && !drafts?.length && <p className="rz-pf-empty">{owner && drafts === undefined ? "Loading projects…" : "No projects yet."}</p>}
    </section>
  );
}

function ProjectGrid({ rels: unfilteredRels }: { rels: any[] }) {
  const rels = visiblePublic(unfilteredRels);
  const from = fromSlug();
  // One batched lookup for every card on the profile; the badge shows only where a hand-off row exists.
  const handoffs = useHandoffs(rels.map((r) => r.id));
  useEffect(() => { if (from) document.getElementById(`rz-proj-${from}`)?.scrollIntoView({ block: "nearest" }); }, [from, rels.length]);
  if (!rels.length) return null;
  return (
    <div className="rz-feed">
      {rels.map((r) => (
        <div key={r.id} className="rz-like-card"><a id={`rz-proj-${r.slug}`} className={`rz-feed-card${r.slug === from ? " rz-came" : ""}`} href={`/release/${r.slug}`}>
          <span className="rz-feed-cover">{r.cover_url || r.coin_image ? <BlobImg src={r.cover_url || r.coin_image} alt={`${r.title} artwork`} /> : <i>{r.title}</i>}</span>
          <span className="rz-feed-meta">{r.slug === from && <em className="rz-came-tag">You came from here</em>}<small>{r.answers?.project_type === "brand" ? "Brand project" : "Artist project"}</small><b>{r.title}</b><HandoffBadge sent={!!handoffs[r.id]} network /></span>
        </a><ProjectHeart releaseId={r.id} /></div>
      ))}
    </div>
  );
}

type Sample = { kind: "image" | "video" | "audio"; url: string; title?: string };

const safeUrl = (v?: string | null) => {
  if (!v) return null;
  try { const u = new URL(v.startsWith("http") ? v : `https://${v}`); return ["http:", "https:"].includes(u.protocol) ? u.href : null; } catch { return null; }
};
const host = (v: string) => { try { return new URL(v).hostname.replace(/^www\./, ""); } catch { return v; } };

/** Renders remote images through a fetched blob: URL (avoids Chrome blocking remote uploads). */
const blobCache = new Map<string, string>();
function BlobImg({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(blobCache.get(src) ?? null);
  useEffect(() => {
    const cached = blobCache.get(src);
    if (cached) { setUrl(cached); return; }
    if (src.startsWith("/")) { setUrl(src); return; }
    let live = true;
    fetch(src).then((r) => r.blob()).then((b) => {
      const typed = b.type && b.type !== "application/octet-stream" ? b : new Blob([b], { type: "image/jpeg" });
      const u = URL.createObjectURL(typed); blobCache.set(src, u); if (live) setUrl(u);
    }).catch(() => live && setUrl(null));
    return () => { live = false; };
  }, [src]);
  return url ? <img src={url} alt={alt} className={className} loading="lazy" /> : <div className={`${className ?? ""} rz-pf-ph`} aria-label={alt} />;
}

function Avatar({ src, name, className }: { src?: string | null; name: string; className: string }) {
  return src ? <BlobImg src={src} alt={name} className={className} /> : <div className={`${className} rz-pf-initial`}>{(name || "?").charAt(0).toUpperCase()}</div>;
}

function useUser() {
  const [uid, setUid] = useState<string | null | undefined>(undefined);
  const [team, setTeam] = useState(false);
  useEffect(() => {
    let live = true;
    let restored = false;
    const apply = async (id: string | null) => {
      if (!live) return;
      setUid(id);
      if (!id) { setTeam(false); return; }
      const { data: t } = await db.rpc("is_team_member", { _user_id: id });
      if (live) setTeam(!!t);
    };
    // Wait for the shared restore/refresh before treating the visitor as signed in or out.
    waitForAuthReady().then(async () => {
      const { data } = await supabase.auth.getSession();
      restored = true;
      if (live) apply(data.session?.user?.id ?? null);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Ignore the empty first event that can fire while the saved session is still restoring.
      if (!restored) return;
      apply(session?.user?.id ?? null);
    });
    return () => { live = false; data.subscription.unsubscribe(); };
  }, []);
  return { uid, team };
}

function OwnerSettings({ onEdit, editing, visibility }: { onEdit: () => void; editing: boolean; visibility?: { isPublic: boolean; busy: boolean; onChange: (v: boolean) => void } }) {
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get("settings") === "1");
  return (
    <div className="rz-settings">
      <button type="button" className="rz-settings-btn" aria-label="Profile settings" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Settings size={17} />
      </button>
      {open && (
        <div className="rz-settings-menu" role="menu">
          <button type="button" className="rz-btn pri" onClick={() => { onEdit(); setOpen(false); }}>{editing ? "Close editor" : "Edit profile"}</button>
          {visibility && (
            <div className="rz-settings-vis">
              <b>Profile visibility</b>
              <span className="rz-vis" role="group" aria-label="Profile visibility">
                <button className={`rz-btn${visibility.isPublic ? " pri" : ""}`} disabled={visibility.busy} aria-pressed={visibility.isPublic} onClick={() => visibility.onChange(true)}>Public</button>
                <button className={`rz-btn${!visibility.isPublic ? " pri" : ""}`} disabled={visibility.busy} aria-pressed={!visibility.isPublic} onClick={() => visibility.onChange(false)}>Private</button>
              </span>
              <small>{visibility.isPublic ? "Public: shown on Creators" : "Private: hidden from Creators"}</small>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function NotFound({ what }: { what: string }) {
  return (
    <div className="rz-head"><h1>{what} not found</h1><p>This profile may not be listed yet or the link is wrong.</p>
      <div className="rz-actions"><a className="rz-btn pri" href="/community.html">Back to Creators</a></div></div>
  );
}

/* ------------------------------ Talent ------------------------------ */

type Creator = {
  id: string; slug: string; display_name: string; photo_url: string | null; disciplines: string[] | null;
  membership_tier: string | null; hourly_rate_cents: number | null; hourly_rate_max_cents?: number | null; rating: number | null; bio: string | null;
  website_url: string | null; portfolio_url: string | null; instagram_url: string | null; user_id: string | null;
  work_samples: Sample[] | null; account_kind?: string; is_public?: boolean; city?: string | null; country?: string | null;
};


export function CreatorProfile({ slug }: { slug: string }) {
  const [c, setC] = useState<Creator | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [view, setView] = useState<Sample | null>(null);
  const [projects, setProjects] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<any[] | undefined>(undefined);
  const { uid, team } = useUser();

  const load = async () => {
    // One wait, then the profile row, published work, team check and drafts load together.
    const session = await waitForAuthReady();
    const authId = session?.user?.id || "anon";
    const signedIn = session?.user?.id || null;
    const [{ data }, { data: rs }, teamRes, draftRes] = await Promise.all([
      once(`creator:${slug}:${authId}`, async () => {
        const res = await db.from("creator_directory")
          .select("id,slug,display_name,photo_url,disciplines,membership_tier,hourly_rate_cents,hourly_rate_max_cents,rating,bio,website_url,portfolio_url,instagram_url,user_id,work_samples,account_kind,is_public,city,country")
          .eq("slug", slug).maybeSingle();
        return res;
      }),
      once(`releases:${authId}`, async () => db.from("releases").select("id,slug,title,creator_name,answers,coin_image,cover_url,user_id,published_at").eq("status", "published").order("published_at", { ascending: false }).limit(500)),
      signedIn ? db.rpc("is_team_member", { _user_id: signedIn }) : Promise.resolve({ data: false }),
      signedIn ? once(`drafts:${authId}`, async () => supabase.rpc("my_releases")) : Promise.resolve({ data: [] }),
    ]);
    setC(data ?? null);
    if (data) document.title = `${data.display_name} | Rhozeland Creators`;
    if (data) {
      const nm = slugify(data.display_name);
      setProjects(visiblePublic((rs ?? []) as any[]).filter((x: any) => (data.user_id && x.user_id === data.user_id) || slugify(x.creator_name || "") === nm));
      const mine = !!signedIn && (data.user_id === signedIn || !!teamRes?.data);
      setDrafts(mine ? ((draftRes?.data || []) as any[]).filter((r) => r.status !== "published" && r.status !== "archived") : []);
    }
  };
  // Start the read as soon as the page mounts. Auth-ready inside load() keeps the token fresh.
  useEffect(() => { void load(); }, [slug]);
  const seenUid = useRef<string | null | undefined>(undefined);
  // Reload only when the signed-in person actually changes, not on every auth tick.
  useEffect(() => {
    if (uid === undefined) return;
    if (seenUid.current === undefined) { seenUid.current = uid; return; }
    if (seenUid.current === uid) return;
    seenUid.current = uid;
    void load();
  }, [uid]);

  const isOwner = !!c && !!uid && (c.user_id === uid || team);
  const isSelf = !!c && !!uid && c.user_id === uid;
  const [visBusy, setVisBusy] = useState(false);
  const setVisibility = async (v: boolean) => {
    if (!c || c.is_public === v) return;
    setVisBusy(true);
    const { error } = await db.rpc("creator_set_visibility", { p_id: c.id, p_public: v });
    setVisBusy(false);
    if (!error) setC({ ...c, is_public: v });
  };
  const fmtR = (n: number) => `$${(n / 100).toLocaleString("en-CA")}`;
  const rate = c?.hourly_rate_cents != null && c.hourly_rate_cents > 0 ? `Starting from ${c.hourly_rate_max_cents != null && c.hourly_rate_max_cents > c.hourly_rate_cents ? `${fmtR(c.hourly_rate_cents)}–${fmtR(c.hourly_rate_max_cents)}` : fmtR(c.hourly_rate_cents)}/hr` : "Rate on request";
  const ig = safeUrl(c?.instagram_url), web = safeUrl(c?.website_url) || safeUrl(c?.portfolio_url);
  const samples = ((c?.work_samples ?? []) as Sample[]).filter(s => s.url?.trim());
  const fan = c?.account_kind === "supporter";

  return (
    <Shell>
      <div className="rz-card rz-profile-glass">
        {c === undefined && <ProfileSkeleton />}
        {c === null && <NotFound what="Creator" />}
        {c && (
          <>
            {isSelf && fan && uid && <SupporterHome userId={uid} heading="Your supporter home" />}
            <div className="rz-pf-top"><ProfileDepth />
              <div className="rz-profile-controls">
                {!isSelf && <SavedShortcut />}
                {isSelf && <OwnerSettings editing={editing} onEdit={() => setEditing((e) => !e)} visibility={{ isPublic: c?.is_public !== false, busy: visBusy, onChange: setVisibility }} />}
              </div>
              <Avatar src={c.photo_url} name={c.display_name} className="rz-pf-photo" />
              <div className="rz-pf-id">
                <h1>{c.display_name}</h1>
                {isSelf && <RhozeosLink />}
                {c.bio?.trim() && <p className="rz-pf-bio rz-profile-intro">{c.bio}</p>}
                {c.user_id && <ProfileProgress userId={c.user_id} />}
                {!!c.disciplines?.length && <div className="rz-pf-tags">{c.disciplines.map((d) => <span key={d}>{d}</span>)}</div>}
                {(!fan || c.rating != null) && <p className="rz-pf-meta">{!fan && <b>{rate}</b>}{!fan && c.rating != null && " · "}{c.rating != null && <>{Number(c.rating).toFixed(1)}<StarIcon size={12} aria-hidden style={{ display: "inline", verticalAlign: "-1px", marginLeft: 3 }} /></>}</p>}
                {(c.city || c.country) && (
                  <p className="rz-pf-meta rz-pf-loc" style={{ opacity: .65, display: "flex", alignItems: "center", gap: 4, fontSize: ".8rem" }}>
                    <MapPin size={13} aria-hidden="true" />
                    {[c.city, COUNTRY_NAMES[c.country || ""] || c.country].filter(Boolean).join(", ")}
                  </p>
                )}
                <ProfileTools kind="creator" slug={c.slug} name={c.display_name} photo={c.photo_url} isOwner={isOwner && c.user_id === uid} />
                {(ig || web) && <div className="rz-pf-actions" style={{ marginTop: ".4rem" }}>
                  {ig && <a className="rz-btn" href={ig} target="_blank" rel="noopener noreferrer">Instagram ↗</a>}
                  {web && <a className="rz-btn" href={web} target="_blank" rel="noopener noreferrer">Website ↗</a>}
                </div>}
              </div>
            </div>

            {editing && isOwner && uid && <CreatorEditor c={c} uid={uid} onSaved={() => { setEditing(false); load(); }} />}

            <ProfileSections>
            <ProfileProjects projects={projects} owner={isSelf} initialDrafts={isSelf ? drafts : []} />
            {/* Owner tab sits with Projects and Liked projects. The full list stays on /submissions. */}
            {isSelf && <section className="rz-pf-sec"><h2>My submissions</h2><p>Projects and Get Featured applications you sent.</p><a className="rz-btn pri" href="/submissions">Open my submissions</a></section>}
            {c.user_id && <LikedProjects userId={c.user_id} />}

            {!fan && samples.length > 0 && <section className="rz-pf-sec"><h2>Work samples</h2>
              {(
                <div className="rz-pf-grid">
                  {samples.map((s, i) => s.kind === "image" ? (
                    <button key={i} type="button" className="rz-pf-tile" onClick={() => setView(s)} aria-label={`Open ${s.title || `work sample ${i + 1}`}`}><BlobImg src={s.url} alt={s.title || `Work sample ${i + 1}`} /></button>
                  ) : embedUrl(s.url) ? (
                    <button key={i} type="button" className="rz-pf-tile rz-pf-link" onClick={() => setView(s)}>
                      <span>{s.kind === "audio" ? <MusicIcon size={16} aria-hidden /> : <PlayIcon size={16} aria-hidden />}</span><b>{s.title || host(s.url)}</b><small>{s.kind === "audio" ? "Listen" : "Play"}</small>
                    </button>
                  ) : (
                    <a key={i} className="rz-pf-tile rz-pf-link" href={s.url} target="_blank" rel="noopener noreferrer">
                      <span>{s.kind === "audio" ? <MusicIcon size={16} aria-hidden /> : <PlayIcon size={16} aria-hidden />}</span><b>{s.title || host(s.url)}</b><small>{s.kind === "audio" ? "Listen" : "Watch"} <ArrowUpRight size={12} aria-hidden /></small>
                    </a>
                  ))}
                </div>
              )}</section>}

            {isSelf && !fan && uid && <SupporterHome userId={uid} heading="Supporting" />}

            <MoreCreators slug={c.slug} tags={c.disciplines ?? []} Avatar={Avatar} />
            </ProfileSections>
          </>
        )}
      </div>
      {view && (
        <Lightbox onClose={() => setView(null)}>
          {view.kind === "image" ? <BlobImg src={view.url} alt={view.title || "Work sample"} className="rz-lightbox-img" />
            : <div className={view.kind === "audio" ? "rz-lightbox-audio" : "rz-lightbox-video"}>
                <iframe src={embedUrl(view.url)!} title={view.title || "Work sample"} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
                <a className="rz-link" href={view.url} target="_blank" rel="noopener noreferrer">Open in new tab ↗</a></div>}
        </Lightbox>
      )}
    </Shell>
  );
}

function CreatorEditor({ c, uid, onSaved }: { c: Creator; uid: string; onSaved: () => void }) {
  const [bio, setBio] = useState(c.bio ?? "");
  const [ig, setIg] = useState(c.instagram_url ?? "");
  const [web, setWeb] = useState(c.website_url ?? "");
  const [samples, setSamples] = useState<Sample[]>((c.work_samples ?? []) as Sample[]);
  const [dname, setDname] = useState(c.display_name);
  const [city, setCity] = useState(c.city ?? "");
  const [country, setCountry] = useState(c.country ?? "");
  const [tags, setTags] = useState((c.disciplines ?? []).join(", "));
  const [rateIn, setRateIn] = useState(c.hourly_rate_cents != null ? String(c.hourly_rate_cents / 100) : "");
  const [rateMax, setRateMax] = useState(c.hourly_rate_max_cents != null ? String(c.hourly_rate_max_cents / 100) : "");
  const [isRange, setIsRange] = useState(c.hourly_rate_max_cents != null);
  const [photo, setPhoto] = useState(c.photo_url ?? "");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const pickPhoto = (f?: File) => {
    if (!f) return;
    if (!f.type.startsWith("image/") || f.size > 15 * 1024 * 1024) { setNote("Photo must be an image up to 15 MB."); return; }
    setPhotoFile(f); setNote("");
  };
  const uploadPhoto = async (cropped: File) => {
    setBusy(true);
    const path = `${uid}/photo-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from("avatars").upload(path, cropped, { contentType: cropped.type });
    setBusy(false);
    if (error) { setNote("Upload failed. Please try again."); setPhotoFile(null); return; }
    setPhoto(supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl);
    setNote(""); setPhotoFile(null);
  };
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const addLink = () => {
    const u = safeUrl(link.trim());
    if (!u) { setNote("Paste a full video or audio link."); return; }
    const audio = /soundcloud|spotify|music\.apple|bandcamp|audiomack|\.mp3|\.wav/i.test(u);
    setSamples((s) => [...s, { kind: audio ? "audio" : "video", url: u }]); setLink(""); setNote("");
  };
  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true); setNote("Uploading…");
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("image/") || f.size > 10 * 1024 * 1024) { setNote("Images only, up to 10 MB each."); continue; }
      const path = `${uid}/samples/${Date.now()}-${f.name.replace(/[^a-z0-9.]+/gi, "-")}`;
      const { error } = await supabase.storage.from("avatars").upload(path, f, { contentType: f.type });
      if (error) { setNote("Upload failed. Please try again."); continue; }
      const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      setSamples((s) => [...s, { kind: "image", url }]); setNote("");
    }
    setBusy(false);
  };
  const save = async () => {
    const rc = rateIn.trim() === "" ? null : Math.round(Number(rateIn) * 100);
    if (!dname.trim()) { setNote("Please add your name."); return; }
    if (rc !== null && (!Number.isFinite(rc) || rc < 0)) { setNote("Rate should be a number, like 85."); return; }
    const rm = !isRange || rateMax.trim() === "" ? null : Math.round(Number(rateMax) * 100);
    if (rm !== null && (!Number.isFinite(rm) || rc === null || rm <= rc)) { setNote("The top of your range should be higher than the starting rate."); return; }
    setBusy(true);
    const { error: e1 } = await db.rpc("creator_save_details", { p_id: c.id, p_name: dname, p_disciplines: tags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8), p_rate_cents: rc, p_photo: photo });
    if (e1) { setBusy(false); setNote("Could not save. Please try again."); return; }
    await db.rpc("creator_save_rate_max", { p_id: c.id, p_max_cents: rm });
    const { error } = await db.rpc("creator_save_profile", { p_id: c.id, p_bio: bio, p_instagram: ig, p_website: web, p_samples: samples });
    if (!error) await db.rpc("creator_save_location", { p_id: c.id, p_city: city.trim() || null, p_country: country || null });
    setBusy(false);
    if (error) setNote("Could not save. Please try again."); else onSaved();
  };

  return (
    <div className="rz-pf-edit">
      <div className="rz-pf-two">
        <div className="rz-field"><label>Name</label><input className="rz-in" maxLength={100} value={dname} onChange={(e) => setDname(e.target.value)} /></div>
        <div className="rz-field">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: ".32rem", flexWrap: "wrap" }}>
            <label style={{ margin: 0 }}>Hourly rate (CAD)</label>
            <label style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, textTransform: "none", letterSpacing: 0, margin: 0 }}><input type="checkbox" checked={isRange} onChange={(e) => setIsRange(e.target.checked)} /> Use a range</label>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input className="rz-in" inputMode="decimal" placeholder={isRange ? "From" : "Starting from"} value={rateIn} onChange={(e) => setRateIn(e.target.value)} />
            {isRange && <><span>–</span><input className="rz-in" inputMode="decimal" placeholder="To" value={rateMax} onChange={(e) => setRateMax(e.target.value)} /></>}
          </div>
        </div>
      </div>
      <div className="rz-pf-two">
        <div className="rz-field"><label>Roles</label><input className="rz-in" placeholder="Photographer, Videographer" value={tags} onChange={(e) => setTags(e.target.value)} /></div>
        <div className="rz-field"><label>Profile photo</label><label className="rz-btn" style={{ cursor: "pointer" }}>{photo ? "Replace photo" : "Upload photo"}<input type="file" accept="image/*" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.currentTarget.value = ""; }} /></label></div>
      </div>
      {photoFile && <CoverEditor file={photoFile} busy={busy} onCancel={() => setPhotoFile(null)} onApply={uploadPhoto} aspect={1} outWidth={900} outHeight={900} title="Adjust profile photo" saveLabel="Save photo" outputName="profile-photo.jpg" />}
      <div className="rz-field"><label>Bio</label><textarea className="rz-in" value={bio} maxLength={2000} onChange={(e) => setBio(e.target.value)} /></div>
      <div className="rz-pf-two">
        <div className="rz-field"><label>Instagram</label><input className="rz-in" placeholder="https://instagram.com/you" value={ig} onChange={(e) => setIg(e.target.value)} /></div>
        <div className="rz-field"><label>Website</label><input className="rz-in" placeholder="https://yoursite.com" value={web} onChange={(e) => setWeb(e.target.value)} /></div>
      </div>
      <LocationFields city={city} country={country} onCity={setCity} onCountry={setCountry} />
      <div className="rz-field"><label>Work samples</label>
        <div className="rz-pf-two">
          <input className="rz-in" placeholder="Paste a YouTube, Vimeo, SoundCloud or Spotify link" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addLink()} />
          <div style={{ display: "flex", gap: ".4rem" }}>
            <button className="rz-btn" type="button" onClick={addLink}>Add link</button>
            <label className="rz-btn" style={{ cursor: "pointer" }}>Upload images<input type="file" accept="image/*" multiple hidden onChange={(e) => upload(e.target.files)} /></label>
          </div>
        </div>
        {samples.length > 0 && (
          <ul className="rz-pf-slist">
            {samples.map((s, i) => (
              <li key={i}><span>{s.kind === "image" ? "Image" : s.kind === "audio" ? "Audio" : "Video"} · {host(s.url)}</span>
                <button type="button" className="rz-link" onClick={() => setSamples((x) => x.filter((_, j) => j !== i))}>Remove</button></li>
            ))}
          </ul>
        )}
      </div>
      {note && <p className="rz-pf-empty">{note}</p>}
      <div className="rz-actions"><button className="rz-btn pri" disabled={busy} onClick={save}>Save profile</button></div>
    </div>
  );
}

/* ------------------------------ Brand ------------------------------ */

type Brand = { slug: string; name: string; logo_url: string | null; category: string | null; bio: string | null; user_id?: string | null };
type Rel = { id: string; slug: string; title: string; creator_name: string; answers: any; coin_image: string | null; published_at: string; user_id?: string | null };

export function BrandProfile({ slug }: { slug: string }) {
  const [rels, setRels] = useState<Rel[] | undefined>(undefined);
  const [brand, setBrand] = useState<Brand | null>(null);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [collabs, setCollabs] = useState<any[]>([]);
  const [drafts, setDrafts] = useState<any[] | undefined>(undefined);
  const { uid } = useUser();

  useEffect(() => {
    if (slug !== "rhozeland") { setCollabs([]); return; }
    fetch("/portfolio-projects.json").then((r) => r.json()).then((d) => setCollabs(visiblePublic(Array.isArray(d) ? d : []))).catch(() => setCollabs([]));
  }, [slug]);

  const load = async () => {
    const session = await waitForAuthReady();
    const authId = session?.user?.id || "anon";
    const signedIn = session?.user?.id || null;
    const [{ data: r }, { data: b }, { data: ce }, draftRes] = await Promise.all([
      once(`releases:${authId}`, async () => db.from("releases").select("id,slug,title,creator_name,answers,coin_image,cover_url,user_id,published_at").eq("status", "published").order("published_at", { ascending: false }).limit(500)).then((res: any) => res),
      once(`brand:${slug}:${authId}`, async () => db.from("brand_profiles").select("slug,name,logo_url,category,bio,user_id").eq("slug", slug).maybeSingle()).then((res: any) => res),
      db.rpc("brand_can_edit", { p_slug: slug }),
      signedIn ? once(`drafts:${authId}`, async () => supabase.rpc("my_releases")) : Promise.resolve({ data: [] }),
    ]);
    setDrafts(signedIn ? ((draftRes?.data || []) as any[]).filter((row: any) => row.status !== "published" && row.status !== "archived") : []);
    const mine = visiblePublic((r ?? []) as Rel[]).filter((x: any) => slugify(x.creator_name || "") === slug || (b?.user_id && x.user_id === b.user_id));
    setRels(mine); setBrand(b ?? null); setCanEdit(!!ce);
    document.title = `${b?.name || mine[0]?.creator_name || "Brand"} | Rhozeland Creators`;
  };
  // Same restored session as creator pages. Owner tools stay hidden until this read sees the signed-in id.
  useEffect(() => { void load(); }, [slug]);
  const seenUid = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (uid === undefined) return;
    if (seenUid.current === undefined) { seenUid.current = uid; return; }
    if (seenUid.current === uid) return;
    seenUid.current = uid;
    void load();
  }, [uid]);

  const name = brand?.name || rels?.[0]?.creator_name || (slug === "rhozeland" ? "Rhozeland" : "");
  const exists = !!brand || (rels?.length ?? 0) > 0 || collabs.length > 0;
  const isSelf = !!uid && !!brand?.user_id && brand.user_id === uid;
  const hiring = (rels ?? []).flatMap((r) =>
    (r.answers?.project_type === "brand" && Array.isArray(r.answers?.roles) ? r.answers.roles : [])
      .map((role: any, i: number) => ({ role, i, r }))
      .filter(({ role }: any) => role && String(role.name || "").trim()));

  return (
    <Shell>
      <div className="rz-card rz-profile-glass">
        {rels === undefined && <ProfileSkeleton />}
        {rels !== undefined && !exists && <NotFound what="Brand" />}
        {rels !== undefined && exists && (
          <>
            <div className="rz-pf-top"><ProfileDepth />
              <div className="rz-profile-controls">
                {!isSelf && <SavedShortcut />}
                {isSelf && exists && <OwnerSettings editing={editing} onEdit={() => setEditing((e) => !e)} />}
              </div>
              <Avatar src={brand?.logo_url} name={name} className="rz-pf-photo rz-pf-logo" />
              <div className="rz-pf-id">
                <h1>{name}</h1>
                {isSelf && <RhozeosLink />}
                {brand?.user_id && <ProfileProgress userId={brand.user_id} />}
                <div className="rz-pf-tags"><span>{brand?.category || "Brand"}</span></div>
                {brand?.bio?.trim() && <p className="rz-pf-bio" style={{ margin: ".4rem 0 .7rem" }}>{brand.bio}</p>}
                <ProfileTools kind="brand" slug={slug} name={name} photo={brand?.logo_url} isOwner={canEdit}
                  onViewRoles={hiring.length === 1 ? `/release/${hiring[0].r.slug}?apply=${hiring[0].i}` : hiring.length ? "#hiring" : rels[0] ? `/release/${rels[0].slug}` : null} />
              </div>
            </div>

            {editing && canEdit && <BrandEditor slug={slug} initial={{ slug, name, logo_url: brand?.logo_url ?? null, category: brand?.category ?? null, bio: brand?.bio ?? null }} onSaved={() => { setEditing(false); load(); }} />}

            <ProfileSections>
            <ProfileProjects projects={rels} owner={isSelf} initialDrafts={isSelf ? drafts : []} />
            {isSelf && <section className="rz-pf-sec"><h2>My submissions</h2><p>Projects and Get Featured applications you sent.</p><a className="rz-btn pri" href="/submissions">Open my submissions</a></section>}
            {collabs.length > 0 && <section className="rz-pf-sec" id="collaborations"><h2>Collaborations</h2>
              <div className="rz-feed">{collabs.map((c) => (
                <a key={c.slug} className="rz-feed-card" href={`/project/${c.slug}`}>
                  {c.image && <img src={c.image} alt="" loading="lazy" />}
                  <span className="rz-feed-meta"><small>{c.artist}</small><b>{c.title}</b></span>
                </a>))}</div>
            </section>}
            {(brand?.user_id || rels[0]?.user_id) && <LikedProjects userId={brand?.user_id || rels[0]?.user_id} />}

            {hiring.length > 0 && <section className="rz-pf-sec" id="hiring"><h2>Currently hiring</h2>
              {(
                <ul className="rz-pf-credits">
                  {hiring.map(({ role, i, r }: any) => (
                    <li key={`${r.id}-${i}`}><a href={`/release/${r.slug}?apply=${i}`}>
                      <b>{role.name}{Number(role.count) > 1 ? ` ×${role.count}` : ""}</b>
                      <span>{r.title}{role.rate ? ` · ${role.rate}` : ""} · Apply ↗</span></a></li>
                  ))}
                </ul>
              )}</section>}
            </ProfileSections>
          </>
        )}
      </div>
    </Shell>
  );
}

function BrandEditor({ slug, initial, onSaved }: { slug: string; initial: Brand; onSaved: () => void }) {
  const [f, setF] = useState(initial);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Brand) => (e: any) => setF({ ...f, [k]: e.target.value });

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const pickPhoto = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 15 * 1024 * 1024) { setNote("Photo must be an image up to 15 MB."); return; }
    setPhotoFile(file); setNote("");
  };
  const uploadLogo = async (cropped: File) => {
    const { data: s } = await supabase.auth.getSession();
    const uid = s.session?.user?.id; if (!uid) { setPhotoFile(null); return; }
    setBusy(true);
    const path = `${uid}/brand-${slug}-${Date.now()}.jpg`;
    const { error } = await supabase.storage.from("avatars").upload(path, cropped, { contentType: cropped.type });
    setBusy(false);
    if (error) { setNote("Upload failed. Please try again."); setPhotoFile(null); return; }
    setF((x) => ({ ...x, logo_url: supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl }));
    setNote(""); setPhotoFile(null);
  };
  const save = async () => {
    setBusy(true);
    const { error } = await db.rpc("brand_save_profile", { p_slug: slug, p_name: f.name, p_logo: f.logo_url, p_category: f.category, p_bio: f.bio });
    setBusy(false);
    if (error) setNote("Could not save. Please try again."); else onSaved();
  };

  return (
    <div className="rz-pf-edit">
      <div className="rz-pf-two">
        <div className="rz-field"><label>Brand name</label><input className="rz-in" value={f.name} onChange={set("name")} /></div>
        <div className="rz-field"><label>Category</label><input className="rz-in" placeholder="Fashion, beverage, tech…" value={f.category ?? ""} onChange={set("category")} /></div>
      </div>
      <div className="rz-field"><label>Bio</label><textarea className="rz-in" maxLength={2000} value={f.bio ?? ""} onChange={set("bio")} /></div>
      <div className="rz-field"><label>Profile photo</label>
        <label className="rz-btn" style={{ cursor: "pointer" }}>{f.logo_url ? "Replace photo" : "Upload photo"}<input type="file" accept="image/*" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.currentTarget.value = ""; }} /></label>
        {photoFile && <CoverEditor file={photoFile} busy={busy} onCancel={() => setPhotoFile(null)} onApply={uploadLogo} aspect={1} outWidth={900} outHeight={900} title="Adjust profile photo" saveLabel="Save photo" outputName="profile-photo.jpg" />}
      </div>
      {note && <p className="rz-pf-empty">{note}</p>}
      <div className="rz-actions"><button className="rz-btn pri" disabled={busy} onClick={save}>Save profile</button></div>
    </div>
  );
}

/* ------------------------------ /me ------------------------------ */
export function MyProfile() {
  const [state, setState] = useState<"load" | "out" | "pick">("load");
  const [path, setPath] = useState<"" | "create" | "support">("");
  const [kind, setKind] = useState<"artist" | "brand" | "supporter">("artist");
  const [auth, setAuth] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [dest, setDest] = useState<{ kind: string; slug: string } | null>(null);
  const go = (p: any, uid?: string | null) => {
    const query = new URLSearchParams();
    const current = new URLSearchParams(location.search);
    for (const key of ["settings", "drafts", "saved"]) if (current.get(key) === "1") query.set(key, "1");
    const href = `/${p.kind}/${p.slug}${query.size ? `?${query}` : ""}`;
    // Client-side route: swap the address without a full document reload.
    history.replaceState(null, "", href);
    try { if (uid) sessionStorage.setItem("rz-my-profile", JSON.stringify({ uid, kind: p.kind, slug: p.slug })); } catch { /* private mode */ }
    setDest({ kind: p.kind, slug: p.slug });
  };
  useEffect(() => {
    let live = true;
    let restored = false;
    const load = async () => {
      // The shared restore decides signed-in vs signed-out. No guessed timeouts.
      await waitForAuthReady();
      const { data } = await supabase.auth.getSession();
      if (!live) return;
      restored = true;
      if (!data.session) {
        try { sessionStorage.removeItem("rz-my-profile"); } catch { /* ignore */ }
        setDest(null);
        setState("out");
        return;
      }
      const uid = data.session.user.id;
      try {
        const cached = JSON.parse(sessionStorage.getItem("rz-my-profile") || "null");
        // Warm session: open the last known profile immediately while my_profile confirms it.
        if (cached?.uid === uid && cached.slug) go(cached, uid);
      } catch { /* ignore a bad cache */ }
      const [{ data: p }, dir] = await Promise.all([
        once("my_profile", async () => db.rpc("my_profile", {})),
        db.from("creator_directory").select("slug,account_kind").eq("user_id", uid).maybeSingle(),
      ]);
      if (!live) return;
      if (p) { go(p, uid); return; }
      if (dir.data?.slug) { go({ kind: "creator", slug: dir.data.slug }, uid); return; }
      setDest(null);
      setState("pick");
    };
    load();
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!live || !restored) return;
      if (session) { setState("load"); load(); return; }
      setState("out");
    });
    return () => { live = false; data.subscription.unsubscribe(); };
  }, []);
  const create = async (useKind?: typeof kind) => {
    setBusy(true); setErr("");
    const k = useKind ?? kind;
    const { data: p, error } = await db.rpc("my_profile", { p_kind: k, p_name: name.trim() || null });
    if (!error && p && k === "artist" && (city.trim() || country)) {
      const { data: row } = await db.from("creator_directory").select("id").eq("slug", p.slug).maybeSingle();
      if (row?.id) await db.rpc("creator_save_location", { p_id: row.id, p_city: city.trim() || null, p_country: country || null });
    }
    setBusy(false);
    if (error || !p) return setErr("Your profile could not be created. Please try again.");
    go(p);
  };
  const chooseSupport = () => { setPath("support"); setKind("supporter"); };
  if (dest?.kind === "brand") return <BrandProfile slug={dest.slug} />;
  if (dest?.slug) return <CreatorProfile slug={dest.slug} />;
  return (
    <Shell>
      <div className="rz-card">
        {state === "load" && <ProfileSkeleton />}
        {state === "out" && <div className="rz-head"><h1>Your profile</h1><p>Sign in or create an account as an Artist, Brand or Supporter.</p><div className="rz-actions"><button className="rz-btn pri" onClick={() => setAuth(true)}>Sign in</button></div>
          {auth && <AuthModal action="" redirectTo={location.href} onClose={() => setAuth(false)} onDone={() => location.reload()} />}</div>}
        {state === "pick" && !path && (
          <div className="rz-head"><h1>Welcome to Rhozeland</h1><p>How do you want to show up here? You can switch this later from Settings.</p>
            <div className="rz-actions" style={{ marginTop: ".8rem" }}>
              <button className="rz-btn pri" onClick={() => { setPath("create"); setKind("artist"); }}>I create</button>
              <button className="rz-btn" onClick={chooseSupport}>I support</button>
            </div>
          </div>
        )}
        {state === "pick" && path === "create" && (
          <div className="rz-head"><h1>What are you creating as?</h1><p>Choose how you show up on Rhozeland. You can edit everything after.</p>
            <div className="rz-actions" style={{ marginTop: ".8rem" }}>
              {([["artist", "Artist"], ["brand", "Brand"]] as const).map(([k, l]) => <button key={k} className={`rz-btn${kind === k ? " pri" : ""}`} onClick={() => setKind(k)}>{l}</button>)}
            </div>
            <div className="rz-field" style={{ marginTop: ".8rem" }}><label>{kind === "brand" ? "Brand name" : "Your name"}</label>
              <input className="rz-in" maxLength={100} placeholder="Leave blank to use your account name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            {kind === "artist" && <LocationFields city={city} country={country} onCity={setCity} onCountry={setCountry} />}
            {err && <p className="rz-pf-empty">{err}</p>}
            <div className="rz-actions"><button className="rz-btn pri" disabled={busy} onClick={() => create()}>{busy ? "Creating…" : "Create profile"}</button><button className="rz-btn" disabled={busy} onClick={() => setPath("")}>Back</button></div>
          </div>
        )}
        {state === "pick" && path === "support" && (
          <div className="rz-head"><h1>Set up your supporter profile</h1><p>Follow projects, hold creator coins and unlock exclusive perks.</p>
            <div className="rz-field" style={{ marginTop: ".8rem" }}><label>Your name</label>
              <input className="rz-in" maxLength={100} placeholder="Leave blank to use your account name" value={name} onChange={(e) => setName(e.target.value)} /></div>
            {err && <p className="rz-pf-empty">{err}</p>}
            <div className="rz-actions"><button className="rz-btn pri" disabled={busy} onClick={() => create("supporter")}>{busy ? "Creating…" : "Create profile"}</button><button className="rz-btn" disabled={busy} onClick={() => setPath("")}>Back</button></div>
          </div>
        )}
      </div>
    </Shell>
  );
}
