import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Shell } from "./shared";
import ProjectStory from "./ProjectStory";
import { ArrowLeft, Share2, MessageCircle, Plus } from 'lucide-react';
import { archiveStatus } from './ProjectHero';
import './project-paper.css';
import { CaseChapters, CaseGallery, CaseIndex, CaseMedia, CaseSection, HowWeMadeIt, MusicEmbed, SourceLink, btsIcon, paletteStyle } from './CaseStudy';
import { MUSIC_EMBEDS, MUSIC_NOTES, YOUTUBE_VIEWS, artistsOf, houseCopy, moreFrom, paletteFor, safeEmbed, safeEventUrl, viewsLabel, visibleCredit, type CaseStudy, type RhozeosRecord } from './case-study';
import { COVERS } from '@/data/covers';
import "./portfolio.css";
import { hasProjectStoryContent } from "./project-story-content";
import { isHiddenProfile, visiblePublic } from "@/lib/hidden-public";
import { hideTestCreators } from "@/lib/public-creators";
import { workLabel } from "@/lib/work-buckets";
import PortfolioHeart from './PortfolioHeart';
import ProjectRewards from './ProjectRewards';
import RelatedProjects from './RelatedProjects';
import HoverFrame, { playCardClip, stopCardClip } from './HoverFrame';
import InterviewClips from './InterviewClips';
import './leaderboard.css';
import './board.css';
import PublicProjectCanvas from './PublicProjectCanvas';
type Entry = { slug: string; title: string; artist: string; image: string; source_url: string; tag: string; date: string; categories: string; video?: string; ratio?: string; rhozeos?: RhozeosRecord; story?: string; cultural_context?: string; rhozeland_contribution?: string };
/** Project folders that really have a poster or a loop. Anything else is not requested. */
const PROJECT_FILES: Record<string, { poster?: string; loop?: string }> = {
  "house-of-horror-2026": { poster: "/projects/house-of-horror-2026/poster.jpg", loop: "/projects/house-of-horror-2026/loop.mp4" },
  "solstalgia-mall": { poster: "/projects/solstalgia-mall/poster.jpg", loop: "/projects/solstalgia-mall/loop.mp4" },
  "server-incognito": { poster: "/projects/server-incognito/poster.jpg", loop: "/projects/server-incognito/loop.mp4" },
  "recess": { poster: "/projects/recess/poster.jpg" },
};
export default function PortfolioPage({ slug }: { slug: string }) {
  const [entry, setEntry] = useState<Entry | null | undefined>();
  const [study, setStudy] = useState<CaseStudy | null | undefined>();
  const [archive, setArchive] = useState<Entry[]>([]);
  const [profiles, setProfiles] = useState<Record<string, string | null>>({});
  const [admin, setAdmin] = useState(false);
  const [editing, setEditing] = useState(false);
  const [details, setDetails] = useState({ story: '', cultural_context: '', rhozeland_contribution: '', coin_mint: '', coin_ticker: '' });
  const [saved, setSaved] = useState(details);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  // A brief.md and stills dropped in /projects/<slug>/ replace the placeholder copy when they arrive.
  const [pack, setPack] = useState<{ brief?: string; role?: string; approach?: string; outcome?: string; poster?: string; loop?: string; stills: string[]; game: boolean }>({ stills: [], game: false });
  const [shared, setShared] = useState(false);
  const share = async () => { const url = location.href; try { if (navigator.share) { await navigator.share({ title: entry?.title, url }); return; } await navigator.clipboard.writeText(url); setShared(true); setTimeout(() => setShared(false), 2000); } catch { /* cancelled */ } };
  useEffect(() => {
    let active = true;
    (supabase.rpc as any)('portfolio_detail', { p_slug: slug }).then(({ data: rows }: any) => { const data = Array.isArray(rows) ? rows[0] : rows; if (active && data) { setDetails(data); setSaved(data); } });
    supabase.auth.getUser().then(async ({ data }) => { if (!data.user) return; const result = await supabase.rpc('has_role', { _user_id: data.user.id, _role: 'admin' }); if (active) setAdmin(result.data === true); });
    return () => { active = false; };
  }, [slug]);
  // Story text only. Coin fields stay out of this public editor.
  const saveDetails = async () => {
    setBusy(true); setError('');
    const payload = { ...details, slug };
    const { error } = await supabase.from('portfolio_details').upsert(payload);
    setBusy(false);
    if (error) { setError('Could not save. Only the Rhozeland team can edit this archive.'); return; }
    setSaved(payload); setEditing(false);
  };
  useEffect(() => {
    let active = true;
    fetch('/portfolio-projects.json').then(r => { if (!r.ok) throw Error(); return r.json(); }).then((rows: Entry[]) => { if (!active) return; const open = visiblePublic(rows); setArchive(open); setEntry(open.find(r => r.slug === slug) || null); }).catch(() => { if (active) setEntry(null); });
    fetch('/case-studies.json').then(r => { if (!r.ok) throw Error(); return r.json(); }).then((data: { caseStudies?: CaseStudy[] }) => { if (active) setStudy((data.caseStudies || []).find(c => c.slug === slug) || null); }).catch(() => { if (active) setStudy(null); });
    hideTestCreators(supabase.from('creator_directory').select('slug,display_name,user_id').eq('is_public', true).eq('approved', true).not('user_id', 'is', null)).then(({ data }) => {
      const names: Record<string, string | null> = {};
      for (const p of data || []) { if (isHiddenProfile(p.display_name, p.slug)) continue; const key = p.display_name.normalize('NFC').trim().toLowerCase(); names[key] = Object.prototype.hasOwnProperty.call(names, key) ? null : p.slug; }
      if (active) setProfiles(names);
    });
    return () => { active = false; };
  }, [slug]);
  const loading = entry === undefined || study === undefined;
  const title = study?.title || entry?.title || '';
  useEffect(() => { if (title) document.title = `${title}: ${study ? 'Case study' : 'Project archive'} | Rhozeland`; }, [title, study]);
  const longWord = title.split(/\s+/).some(w => w.length > 9); // a long single word at full size would break mid-word in the header column
  // Indoléstic stays off the credit line. Ooak is a real client, so that name is allowed through.
  const artists = (entry ? artistsOf(entry.artist) : study ? [study.client] : []).filter((name) => visibleCredit(name));
  const say = (value?: string) => value ? houseCopy(slug, value) : value;
  const profileOf = (name: string) => profiles[name.normalize('NFC').trim().toLowerCase()];
  const creatorSlug = artists.map(profileOf).find(Boolean);
  const views = YOUTUBE_VIEWS[slug];
  const brief = pack.brief || say(study?.brief);
  const role = pack.role || say(study?.role);
  const approach = pack.approach || say(study?.approach);
  const outcome = pack.outcome || say(study?.outcome);
  // Curated poster and loop win. Product pages stay still when the manifest has no loop.
  const spec = COVERS[slug];
  // The project header is a 16:9 frame, so it uses the 16:9 still and loop. The Work grid keeps the 16:10 poster.
  const film = spec?.cover ? "" : (spec ? (spec.loop16x9 || spec.loop || "") : (pack.loop || study?.video || entry?.video));
  const poster = spec?.cover || spec?.hero || spec?.poster || pack.poster || study?.cover || entry?.image;
  // The link preview uses the same still as the page, so a share card cannot show an older picture.
  useEffect(() => {
    if (!poster) return;
    const abs = new URL(poster, location.origin).href;
    let tag = document.querySelector('meta[property="og:image"]');
    if (!tag) {
      tag = document.createElement("meta");
      tag.setAttribute("property", "og:image");
      document.head.appendChild(tag);
    }
    const previous = tag.getAttribute("content");
    tag.setAttribute("content", abs);
    return () => { if (previous != null) tag.setAttribute("content", previous); };
  }, [poster]);
  const frames = [...(study?.stills || []), ...pack.stills, ...photos];
  // One layout for every project: a section shows only when its data exists, so archive entries simply carry fewer of them.
  const embed = safeEmbed(study?.embed || MUSIC_EMBEDS[slug]);
  // A single YouTube film plays in the header. A playlist or music embed stays in Listen.
  const embedId = (embed.match(/\/embed\/([\w-]{11})(?:\?|$)/) || [])[1] || "";
  // Archive YouTube links stay off the header. A blocked embed was covering Bank and other stills with a black sign-in wall.
  const headerYt = film ? "" : (embedId || study?.youtube || "");
  const source = study?.instagram ? (/^https?:/.test(study.instagram) ? study.instagram : '') : !headerYt ? entry?.source_url || '' : '';
  const more = moreFrom(archive, slug, artists).slice(0, 8);
  const status = entry ? archiveStatus(entry.tag, entry.date) : '';
  const catLabel = study ? workLabel(study) : "";
  const tags = study ? (catLabel ? [catLabel] : []) : entry ? [entry.tag, entry.date, status].filter(Boolean) : [];
  const eyebrow = study ? ["Case study", catLabel, study.year].filter(Boolean).join(" · ") : ["Project archive", entry?.tag, entry?.date].filter(Boolean).join(" · ");
  const hasStory = [saved.story, saved.cultural_context, saved.rhozeland_contribution].some(t => hasProjectStoryContent(t));
  // A local loop owns the header. The full YouTube film then stays in Listen, so a blocked embed cannot replace the still.
  const listen = embedId && film ? embed : (embedId ? "" : embed);
  const eventUrl = safeEventUrl(study?.eventUrl);
  const note = MUSIC_NOTES[slug] || null;
  useEffect(() => {
    let on = true;
    // Packshot pages keep the old white-background set out of the main photo row.
    // A page that brings its own stills or packshots does not also load the old folder.
    const key = study?.packshots?.length || study?.stills?.length ? "" : (study?.gallery || slug);
    fetch("/galleries/manifest.json").then((r) => (r.ok ? r.json() : {})).then((m: Record<string, string[]>) => { if (on) setPhotos(Array.isArray(m?.[key]) ? m[key] : []); }).catch(() => { if (on) setPhotos([]); });
    // Only files that are actually in the repo. Probing missing paths 404s on the live site.
    const known = PROJECT_FILES[slug];
    if (known) setPack({ stills: [], game: false, poster: known.poster, loop: known.loop });
    else setPack({ stills: [], game: false });
    return () => { on = false; };
  }, [slug, study?.gallery, study?.packshots?.length, study?.stills?.length]);
  const facts = (study?.facts || []).filter((f) => f.value && !/missing/i.test(f.value));
  const people = (study?.people || []).filter((p) => visibleCredit(p.name) && !/missing/i.test(p.name));
  const interviewClips = (study?.interviewMedia || []).filter(item => item.bunnyId);
  const liveClips = (study?.liveMedia || []).filter(item => item.bunnyId);
  const btsClips = (study?.btsMedia || []).filter(item => item.bunnyId);
  const index = ([['listen', 'Listen', !!listen], ['results', 'Results', views != null || facts.length], ['brief', 'Brief', brief], ['role', 'Our role', role || study?.deliverables?.length], ['process', 'Process', !study?.short && (approach || study?.process?.length)], ['timeline', 'Timeline', !study?.short && study?.timeline?.length], ['outcome', 'Outcome', outcome], ['interviews', 'Interviews', study?.interviews?.length || study?.films?.length || interviewClips.length], ['live', 'Live performance', liveClips.length], ['made', 'How we made it', study?.bts_media?.length], ['versions', 'Versions', study?.versions?.length], ['bts', 'Behind the scenes', study?.bts?.length], ['credits', 'Credits', true]] as [string, string, unknown][]).filter(([, , has]) => has).map(([id, label]) => [id, label] as [string, string]);
  const names = (linked: boolean) => artists.map((name, i) => { const profile = linked ? profileOf(name) : null; return <span key={name}>{i > 0 && ' · '}{profile ? <a href={`/creator/${profile}`}>{name}</a> : name}</span>; });
  // These pages already have a pitch. Sefra uses the same Cozal live-run page as Holy Water, so backing him stays one quiet link.
  const pitch = ({ "solstalgia-mall": "solstalgia-mall", "server-incognito": "server-incognito", "sefra-cozal": "cozal-live-run", "holy-water-cozal": "cozal-live-run", fus: "fus-freestyles-season-2" } as Record<string, string>)[slug];
  const credits = <>
    <dl className="rz-cs-facts">
      {people.map((p) => <div key={p.role + p.name}><dt className="rz-mono">{say(p.role)}</dt><dd>{say(p.name)}</dd></div>)}
      {study?.client && visibleCredit(study.client) && <div><dt className="rz-mono">Client</dt><dd>{say(study.client)}</dd></div>}
      {!study && artists.length > 0 && <div><dt className="rz-mono">{artists.length > 1 ? 'Collaborators' : 'Artist'}</dt><dd>{names(true)}</dd></div>}
      {role && <div><dt className="rz-mono">Rhozeland</dt><dd>{role}</dd></div>}
      {(study?.released || entry?.date) && <div><dt className="rz-mono">Released</dt><dd>{study?.released || entry?.date}</dd></div>}
      {entry?.tag && <div><dt className="rz-mono">Format</dt><dd>{entry.tag}</dd></div>}
    </dl>
    <div className="rz-cs-actions">
      {creatorSlug
        ? <a className="rz-pill rz-pill--glass" href={`/creator/${creatorSlug}`}><MessageCircle aria-hidden /> Message the creator</a>
        : <a className="rz-pill rz-pill--glass" href="/create.html?new=1"><Plus aria-hidden /> Start a project</a>}
    </div>
  </>;
  return <Shell className="rz-release-view"><article className="rz-portfolio rz-ws-dark rz-archive-dark rz-pp rz-cs" data-palette={study ? undefined : paletteFor(slug)} style={paletteStyle(study?.palette?.stops)}>
    <div className="rz-pp-top">
      <Button variant="ghost" asChild><a href="/discover.html" onClick={e => { try { const ref = document.referrer ? new URL(document.referrer) : null; if (ref && ref.origin === location.origin && /^\/discover/.test(ref.pathname) && history.length > 1) { e.preventDefault(); history.back(); } } catch { /* fall through to link */ } }}><ArrowLeft size={18} /> Discover</a></Button>
      {(entry || study) && <div className="rz-portfolio-tools">{entry && <PortfolioHeart slug={slug} corner />}<Button variant="outline" size="icon" className="rz-portfolio-share" aria-label={shared ? 'Link copied' : 'Share project'} title={shared ? 'Link copied' : 'Share project'} onClick={share}><Share2 size={18} /></Button>{admin && entry && <Button variant="outline" onClick={() => setEditing(!editing)}>{editing ? 'Close editor' : 'Edit project record'}</Button>}</div>}
    </div>
    {loading ? <p>Loading project…</p> : !entry && !study ? <h1>Project not found</h1> : <>
      <header className="rz-cs-head rz-spectral">
        <div className="rz-cs-head-copy">
          <p className="rz-mono">{eyebrow}</p>
          <div className="rz-cs-titleline">
            <h1 style={longWord ? { fontSize: 'clamp(2.25rem,5vw,4.25rem)' } : undefined}>{title}</h1>
            {/* Quiet mark for the four projects that already have a RhozeOS page. Same address as before, no pitch. */}
            {pitch && <a className="rz-token-stamp" href={`https://rhozeland.app/pitch/${pitch}`} target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="currentColor" strokeWidth="1.3" /><path d="M5.1 8.2 7 10.1 10.9 5.8" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>Tokenized</a>}
          </div>
          {/* Skip the client line when it only repeats the title, as on Runner's Club. */}
          {study ? (say(study.client) && say(study.client) !== title ? <p className="rz-cs-client">{say(study.client)}</p> : null) : <p className="rz-cs-client">{names(true)}</p>}
          {(views != null || facts.length > 0) && <div id="results">{views != null && <p className="rz-cs-results"><span className="rz-mono">Results</span><b>{views.toLocaleString("en-CA")}</b><span>{viewsLabel(views).replace(/^\S+\s/, "")}</span></p>}{facts.length > 0 && <ul className="rz-cs-facts-list">{facts.map((f) => <li key={f.metric}><span className="rz-mono">{say(f.metric)}</span><b>{say(f.value)}</b></li>)}</ul>}</div>}
          {tags.length > 0 && <ul className="rz-cs-tags" aria-label={study ? 'Deliverables' : 'Project details'}>{tags.map(t => <li className="rz-mono" key={t}>{t}</li>)}</ul>}
          {(source || eventUrl || slug === "solstalgia-mall" || !!study?.links?.length || slug === "sefra-cozal" || slug === "holy-water-cozal") && <div className="rz-cs-actions">{/* The film already plays on this page. A YouTube exit would send the visitor away. */}{source && !(slug === "solstalgia-mall" && source.includes("/shop")) && !(listen && /youtu/i.test(source)) && <SourceLink url={source} />}{eventUrl && <a className="rz-pill" href={eventUrl} target="_blank" rel="noopener noreferrer">Event page</a>}{study?.links?.map((l) => <a key={l.href} className="rz-pill" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>)}{/* Quiet path to the existing Live Run page. The Tokenized seal stays the small mark. */}{(slug === "sefra-cozal" || slug === "holy-water-cozal") && <a className="rz-pill rz-pill--glass" href="https://rhozeland.app/pitch/cozal-live-run" target="_blank" rel="noopener noreferrer">Back Cozal</a>}{slug === "solstalgia-mall" && <a className="rz-pill" href="https://solstalgia.online" target="_blank" rel="noopener noreferrer">Play the game</a>}{slug === "solstalgia-mall" && <a className="rz-pill" href="/shop?collection=Solstalgia%20Mall">Shop the collection</a>}</div>}
        </div>
        {/* Film sits under the title so the first screen names the project. */}
        <CaseMedia youtube={headerYt} video={headerYt ? "" : film} cover={poster} ratio={spec?.fit === "contain" ? "3/2" : (study?.ratio || entry?.ratio)} title={title} fit={spec?.fit} focus={spec?.focal || spec?.focus} />
      </header>
      {slug === "solstalgia-mall" && pack.game && <iframe className="rz-cs-game" src={`/projects/${slug}/index.html`} title="Solstalgia Mall" />}
      {!!study?.chapters?.length && <CaseChapters chapters={study.chapters} />}
      {!!study?.packshots?.length && <CaseGallery images={study.packshots} title={`${title} products`} product />}
      {frames.length > 0 && !study?.chapters?.length && <CaseGallery images={frames} title={title} />}
      {editing && entry && <section className="rz-ws"><h2>Edit project record</h2>{([['story', 'The story'], ['cultural_context', 'Cultural context'], ['rhozeland_contribution', "Rhozeland's contribution"]] as const).map(([key, label]) => <label key={key}>{label}<textarea className="rz-in" rows={4} value={details[key]} onChange={e => setDetails({ ...details, [key]: e.target.value })} /></label>)}<Button variant="outline" disabled={busy} onClick={saveDetails}>{busy ? 'Saving…' : 'Save project record'}</Button>{error && <p role="alert">{error}</p>}</section>}
      <div className="rz-cs-body">
        <CaseIndex items={index} />
        <div className="rz-cs-main">
          {listen && <CaseSection id="listen" label="Listen"><MusicEmbed url={listen} title={title} note={note} />{slug === "recess" && !film && <p className="rz-cs-note">The film will play here when the final cut is in.</p>}</CaseSection>}
          {brief && <CaseSection id="brief" label="Brief"><p className="rz-cs-lede">{brief}</p></CaseSection>}
          {study && (role || !!study.deliverables?.length) && <CaseSection id="role" label="Our role">{role && <p>{role}</p>}{!!study.deliverables?.length && <ul className="rz-cs-chips">{study.deliverables.map(d => <li key={d}>{say(d)}</li>)}</ul>}</CaseSection>}
          {study && !study.short && (approach || !!study.process?.length || study.promo) && <CaseSection id="process" label="Process">{study.promo && <figure className="rz-cs-promo"><video src={study.promo.src} poster={study.promo.poster} controls playsInline preload="metadata" aria-label={study.promo.label} /><figcaption className="rz-mono">{study.promo.label}</figcaption></figure>}{approach && <p>{approach}</p>}{!!study.process?.length && <ol className="rz-cs-process">{study.process.map((step, i) => <li key={step}><span className="rz-mono">{String(i + 1).padStart(2, "0")}</span>{say(step)}</li>)}</ol>}</CaseSection>}
          {study && !study.short && !!study.timeline?.length && <CaseSection id="timeline" label="Timeline"><ol className="rz-cs-process">{study.timeline.map((step) => <li key={step.date + step.event}><span className="rz-mono">{step.date}</span>{say(step.event)}</li>)}</ol></CaseSection>}
          {outcome && <CaseSection id="outcome" label="Outcome"><p className="rz-cs-lede">{outcome}</p></CaseSection>}
          {(!!study?.interviews?.length || !!study?.films?.length || interviewClips.length > 0) && <CaseSection id="interviews" label="Interviews">{interviewClips.length > 0 && <InterviewClips items={interviewClips} featureFirst />}{!!study?.films?.length && <div className="rz-cs-films">{study.films.map((f) => <figure key={f.src}><video src={f.src} poster={poster || undefined} controls playsInline preload="metadata" aria-label={f.label} onError={(e) => { e.currentTarget.hidden = true; }} onClick={(e) => { const v = e.currentTarget; if (v.paused) void v.play().catch(() => undefined); }} /><figcaption><b>{f.label}</b></figcaption></figure>)}</div>}{!!study?.interviews?.length && <ul className="rz-cs-interviews">{study.interviews.map((line) => <li key={line}>{say(line)}</li>)}</ul>}</CaseSection>}
          {liveClips.length > 0 && <CaseSection id="live" label="Live performance"><InterviewClips items={liveClips} /></CaseSection>}
          {btsClips.length > 0 && <CaseSection id="behind" label="Behind the scenes"><InterviewClips items={btsClips} /></CaseSection>}
          {!!study?.bts_media?.length && <CaseSection id="made" label="How we made it"><HowWeMadeIt steps={study.bts_media} /></CaseSection>}
          {!!study?.versions?.length && <CaseSection id="versions" label="Versions and prototypes"><ol className="rz-cs-steps" style={{ '--n': study.versions.length } as React.CSSProperties}>{study.versions.map((v, n) => <li key={v.label}><i className="rz-mono">{`V${n + 1}`}</i><b className="rz-mono">{v.label}</b>{v.note && <span>{v.note}</span>}</li>)}</ol></CaseSection>}
          {!!study?.bts?.length && <CaseSection id="bts" label="Behind the scenes"><ul className="rz-cs-bts">{study.bts.map((t, n) => { const Icon = btsIcon(t, n); return <li className="rz-glass" key={t}><Icon size={20} strokeWidth={1.75} aria-hidden /><span>{t}</span></li>; })}</ul></CaseSection>}
          {hasStory && <PublicProjectCanvas><ProjectStory story={{ ...saved, story: say(saved.story) || "", cultural_context: say(saved.cultural_context) || "", rhozeland_contribution: say(saved.rhozeland_contribution) || "" }} /></PublicProjectCanvas>}
          <CaseSection id="credits" label="Credits">{credits}</CaseSection>
        </div>
      </div>
      {entry && <div className="rz-portfolio-activity rz-cs-activity" aria-label="Project activity"><ProjectRewards portfolioSlug={slug} /></div>}
      {more.length > 0 && <section className="rz-cs-more" aria-label={`More from ${study?.client || artists[0]}`}>
        <h2>More from {study?.client || artists[0]}</h2>
        <div className="rz-cs-more-row">{more.map(m => <a key={m.slug} href={`/project/${m.slug}`} onMouseEnter={playCardClip} onMouseLeave={stopCardClip} onFocus={playCardClip} onBlur={stopCardClip}><HoverFrame slug={m.slug} image={m.image} /><b>{m.title}</b><span className="rz-mono">{[m.tag, m.date].filter(Boolean).join(' · ')}</span></a>)}</div>
      </section>}
      {entry && more.length === 0 && <RelatedProjects href={`/project/${slug}`} artist={entry.artist} categories={entry.categories || entry.tag} />}
      <section className="rz-cs-launch">
        {(film || poster) && (film
          ? <video src={film} poster={poster || undefined} muted loop playsInline autoPlay />
          : <img src={poster || ''} alt="" />)}
        <div className="rz-cs-launch-glass">
          <h2>Launch yours.</h2>
          <p>Bring us the idea. We make it and launch it.</p>
          <a className="rz-pill" href={`/start?ref=${encodeURIComponent(slug)}`}>Start a project</a>
        </div>
      </section>
    </>}
  </article></Shell>;
}
