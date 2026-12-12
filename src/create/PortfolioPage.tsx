import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Shell } from "./shared";
import ProjectStory from "./ProjectStory";
import ReleasePrice, { formatReleasePrice } from "./ReleasePrice";
import { ArrowLeft, ArrowRight, ArrowUpRight, Share2, Coins, MessageCircle, Plus } from 'lucide-react';
import { archiveStatus } from './ProjectHero';
import './project-paper.css';
import { CaseCover, CaseIndex, CaseSection, HowWeMadeIt, SourceLink, WatchFacade, btsIcon, paletteStyle } from './CaseStudy';
import { artistsOf, moreFrom, paletteFor, youtubeId, type CaseStudy } from './case-study';
import { RHOZEOS_APP_BASE } from './distribution';
import { tokenPairingError, TOKEN_PAIRING_NOTICE } from "./token-pairing";
import "./portfolio.css";
import { hasProjectStoryContent } from "./project-story-content";
import { visiblePublic } from "@/lib/hidden-public";
import PortfolioHeart from './PortfolioHeart';
import ProjectRewards from './ProjectRewards';
import RelatedProjects from './RelatedProjects';
import './leaderboard.css';
import './board.css';
import PublicProjectCanvas from './PublicProjectCanvas';
type Entry = { slug: string; title: string; artist: string; image: string; source_url: string; tag: string; date: string; categories: string; story?: string; cultural_context?: string; rhozeland_contribution?: string };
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
  const [price, setPrice] = useState<number | null>(null);
  const [marketCap, setMarketCap] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const share = async () => { const url = location.href; try { if (navigator.share) { await navigator.share({ title: entry?.title, url }); return; } await navigator.clipboard.writeText(url); setShared(true); setTimeout(() => setShared(false), 2000); } catch { /* cancelled */ } };
  useEffect(() => {
    let active = true;
    (supabase.rpc as any)('portfolio_detail', { p_slug: slug }).then(({ data: rows }: any) => { const data = Array.isArray(rows) ? rows[0] : rows; if (active && data) { setDetails(data); setSaved(data); } });
    supabase.auth.getUser().then(async ({ data }) => { if (!data.user) return; const result = await supabase.rpc('has_role', { _user_id: data.user.id, _role: 'admin' }); if (active) setAdmin(result.data === true); });
    return () => { active = false; };
  }, [slug]);
  useEffect(() => {
    let active = true; setPrice(null); setMarketCap(null);
    if (!saved.coin_mint) return;
    const load = () => supabase.functions.invoke('pumpfun-coin', { body: { mint: saved.coin_mint } }).then(({ data }) => { if (active) { setPrice(typeof data?.priceUsd === 'number' && Number.isFinite(data.priceUsd) ? data.priceUsd : null); setMarketCap(typeof data?.mcap === 'number' && Number.isFinite(data.mcap) ? data.mcap : null); } });
    load(); const timer = setInterval(load, 60000);
    return () => { active = false; clearInterval(timer); };
  }, [saved.coin_mint]);
  const saveDetails = async () => {
    const invalid = tokenPairingError(details.coin_mint);
    if (invalid) { setError(invalid); return; }
    setBusy(true); setError('');
    const payload = { ...details, slug, coin_mint: details.coin_mint.trim() };
    const { error } = await supabase.from('portfolio_details').upsert(payload);
    setBusy(false);
    if (error) { setError('Could not save. Only the Rhozeland team can edit this archive.'); return; }
    setSaved(payload); setEditing(false);
  };
  useEffect(() => {
    let active = true;
    fetch('/portfolio-projects.json').then(r => { if (!r.ok) throw Error(); return r.json(); }).then((rows: Entry[]) => { if (!active) return; const open = visiblePublic(rows); setArchive(open); setEntry(open.find(r => r.slug === slug) || null); }).catch(() => { if (active) setEntry(null); });
    fetch('/case-studies.json').then(r => { if (!r.ok) throw Error(); return r.json(); }).then((data: { caseStudies?: CaseStudy[] }) => { if (active) setStudy((data.caseStudies || []).find(c => c.slug === slug) || null); }).catch(() => { if (active) setStudy(null); });
    supabase.from('creator_directory').select('slug,display_name,user_id').eq('is_public', true).eq('approved', true).not('user_id', 'is', null).then(({ data }) => {
      const names: Record<string, string | null> = {};
      for (const p of data || []) { const key = p.display_name.normalize('NFC').trim().toLowerCase(); names[key] = Object.prototype.hasOwnProperty.call(names, key) ? null : p.slug; }
      if (active) setProfiles(names);
    });
    return () => { active = false; };
  }, [slug]);
  const loading = entry === undefined || study === undefined;
  const title = study?.title || entry?.title || '';
  useEffect(() => { if (title) document.title = `${title} — ${study ? 'Case study' : 'Project archive'} | Rhozeland`; }, [title, study]);
  const artists = entry ? artistsOf(entry.artist) : study ? [study.client] : [];
  const profileOf = (name: string) => profiles[name.normalize('NFC').trim().toLowerCase()];
  const creatorSlug = artists.map(profileOf).find(Boolean);
  const yt = study?.youtube || youtubeId(entry?.source_url);
  const source = study?.instagram ? (/^https?:/.test(study.instagram) ? study.instagram : '') : !yt ? entry?.source_url || '' : '';
  const more = moreFrom(archive, slug, artists).slice(0, 8);
  const status = entry ? archiveStatus(entry.tag, entry.date) : '';
  const tags = study ? study.deliverables || [] : entry ? [entry.tag, entry.date, status].filter(Boolean) : [];
  const eyebrow = study ? ['Case study', (study.discipline || []).join(' / '), study.year].filter(Boolean).join(' · ') : ['Project archive', entry?.tag, entry?.date].filter(Boolean).join(' · ');
  const hasStory = [saved.story, saved.cultural_context, saved.rhozeland_contribution].some(t => hasProjectStoryContent(t));
  const index = study ? ([['brief', 'Brief', study.brief], ['role', 'Our role', study.role || study.deliverables?.length], ['process', 'Process', study.approach || study.process?.length], ['made', 'How we made it', study.bts_media?.length], ['versions', 'Versions', study.versions?.length], ['bts', 'Behind the scenes', study.bts?.length], ['outcome', 'Outcome', study.outcome], ['credits', 'Credits', true]] as [string, string, unknown][]).filter(([, , has]) => has).map(([id, label]) => [id, label] as [string, string]) : [];
  const names = (linked: boolean) => artists.map((name, i) => { const profile = linked ? profileOf(name) : null; return <span key={name}>{i > 0 && ' · '}{profile ? <a href={`/creator/${profile}`}>{name}</a> : name}</span>; });
  const credits = <>
    <dl className="rz-cs-facts">
      {study?.client && <div><dt className="rz-mono">Client</dt><dd>{study.client}</dd></div>}
      {!study && artists.length > 0 && <div><dt className="rz-mono">{artists.length > 1 ? 'Collaborators' : 'Artist'}</dt><dd>{names(true)}</dd></div>}
      {study?.role && <div><dt className="rz-mono">Rhozeland</dt><dd>{study.role}</dd></div>}
      {(study?.released || entry?.date) && <div><dt className="rz-mono">Released</dt><dd>{study?.released || entry?.date}</dd></div>}
      {entry?.tag && <div><dt className="rz-mono">Format</dt><dd>{entry.tag}</dd></div>}
    </dl>
    <div className="rz-cs-actions">
      {creatorSlug
        ? <a className="rz-pill rz-pill--glass" href={`/creator/${creatorSlug}`}><MessageCircle aria-hidden /> Message the creator</a>
        : <a className="rz-pill rz-pill--glass" href="/create.html?new=1"><Plus aria-hidden /> Create a project</a>}
    </div>
    {saved.coin_mint && <p className="rz-cs-note"><Coins size={14} aria-hidden style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />Holders of {saved.coin_ticker ? `$${saved.coin_ticker}` : 'the project coin'} unlock this project's exclusive workspace. Backing moves to RhozeOS. <a className="link-quiet" href="/about.html#rhozeos">Backers (via RhozeOS)</a></p>}
    {!saved.coin_mint && admin && entry && <Button size="sm" variant="outline" style={{ marginTop: 12 }} onClick={() => setEditing(true)}>Attach a coin</Button>}
  </>;
  const watch = yt ? <WatchFacade id={yt} title={title} /> : source ? <SourceLink url={source} /> : null;
  return <Shell className="rz-release-view"><article className="rz-portfolio rz-ws-dark rz-archive-dark rz-pp rz-cs" data-palette={study ? undefined : paletteFor(slug)} style={paletteStyle(study?.palette?.stops)}>
    <div className="rz-pp-top">
      <Button variant="ghost" asChild><a href="/discover.html" onClick={e => { try { const ref = document.referrer ? new URL(document.referrer) : null; if (ref && ref.origin === location.origin && /^\/discover/.test(ref.pathname) && history.length > 1) { e.preventDefault(); history.back(); } } catch { /* fall through to link */ } }}><ArrowLeft size={18} /> Discover</a></Button>
      {(entry || study) && <div className="rz-portfolio-tools">{entry && <PortfolioHeart slug={slug} corner />}<Button variant="outline" size="icon" className="rz-portfolio-share" aria-label={shared ? 'Link copied' : 'Share project'} title={shared ? 'Link copied' : 'Share project'} onClick={share}><Share2 size={18} /></Button>{admin && entry && <Button variant="outline" onClick={() => setEditing(!editing)}>{editing ? 'Close editor' : 'Edit project record'}</Button>}</div>}
    </div>
    {loading ? <p>Loading project…</p> : !entry && !study ? <h1>Project not found</h1> : <>
      <header className={`rz-cs-head rz-spectral${study ? '' : ' is-lite'}`}>
        <div className="rz-cs-head-copy">
          <p className="rz-mono">{eyebrow}</p>
          <h1>{title}</h1>
          <p className="rz-cs-client">{study ? study.client : names(true)}</p>
          {tags.length > 0 && <ul className="rz-cs-tags" aria-label={study ? 'Deliverables' : 'Project details'}>{tags.map(t => <li className="rz-mono" key={t}>{t}</li>)}</ul>}
          {study?.palette?.name && <p className="rz-mono rz-cs-palette"><i aria-hidden />{study.palette.name}</p>}
        </div>
        <CaseCover youtube={yt} cover={study ? study.cover : entry?.image} alt={`${title} cover`} />
      </header>
      {editing && entry && <section className="rz-ws"><h2>Edit project record</h2>{([['story', 'The story'], ['cultural_context', 'Cultural context'], ['rhozeland_contribution', "Rhozeland's contribution"]] as const).map(([key, label]) => <label key={key}>{label}<textarea className="rz-in" rows={4} value={details[key]} onChange={e => setDetails({ ...details, [key]: e.target.value })} /></label>)}<label>Solana contract address<input className="rz-in" value={details.coin_mint} onChange={e => setDetails({ ...details, coin_mint: e.target.value })} /></label><label>Ticker<input className="rz-in" value={details.coin_ticker} onChange={e => setDetails({ ...details, coin_ticker: e.target.value.toUpperCase() })} /></label><p className="rz-note">{TOKEN_PAIRING_NOTICE}</p><Button variant="outline" disabled={busy} onClick={saveDetails}>{busy ? 'Saving…' : 'Save project record'}</Button>{error && <p role="alert">{error}</p>}</section>}
      {study ? <div className="rz-cs-body">
        <CaseIndex items={index} />
        <div className="rz-cs-main">
          {study.brief && <CaseSection id="brief" label="Brief"><p className="rz-cs-lede">{study.brief}</p></CaseSection>}
          {(study.role || !!study.deliverables?.length) && <CaseSection id="role" label="Our role">{study.role && <p>{study.role}</p>}{!!study.deliverables?.length && <ul className="rz-cs-chips">{study.deliverables.map(d => <li key={d}>{d}</li>)}</ul>}</CaseSection>}
          {(study.approach || !!study.process?.length) && <CaseSection id="process" label="Process">{study.approach && <p>{study.approach}</p>}{!!study.process?.length && <ol className="rz-cs-process">{study.process.map((step, i) => <li key={step}><span className="rz-mono">{String(i + 1).padStart(2, "0")}</span>{step}</li>)}</ol>}</CaseSection>}
          {!!study.bts_media?.length && <CaseSection id="made" label="How we made it"><HowWeMadeIt steps={study.bts_media} /></CaseSection>}
          {!!study.versions?.length && <CaseSection id="versions" label="Versions and prototypes"><ol className="rz-cs-steps" style={{ '--n': study.versions.length } as React.CSSProperties}>{study.versions.map((v, n) => <li key={v.label}><i className="rz-mono">{`V${n + 1}`}</i><b className="rz-mono">{v.label}</b>{v.note && <span>{v.note}</span>}</li>)}</ol></CaseSection>}
          {!!study.bts?.length && <CaseSection id="bts" label="Behind the scenes"><ul className="rz-cs-bts">{study.bts.map((t, n) => { const Icon = btsIcon(t, n); return <li className="rz-glass" key={t}><Icon size={20} strokeWidth={1.75} aria-hidden /><span>{t}</span></li>; })}</ul></CaseSection>}
          {watch && <section className="rz-cs-sec in" aria-label="Watch"><h2 className="rz-mono">{yt ? 'Watch' : 'See it'}</h2>{watch}</section>}
          {study.outcome && <CaseSection id="outcome" label="Outcome"><p className="rz-cs-lede">{study.outcome}</p></CaseSection>}
          {hasStory && <PublicProjectCanvas><ProjectStory story={saved} /></PublicProjectCanvas>}
          <CaseSection id="credits" label="Credits">{credits}</CaseSection>
        </div>
      </div> : <div className="rz-cs-lite">
        {watch && <section className="rz-cs-sec in" aria-label={yt ? 'Watch' : 'Source'}><h2 className="rz-mono">{yt ? 'Watch' : /soundcloud|spotify|music\.apple|bandcamp|audiomack/i.test(source) ? 'Listen' : 'See it'}</h2>{watch}</section>}
        {hasStory && <PublicProjectCanvas><ProjectStory story={saved} /></PublicProjectCanvas>}
        <section className="rz-cs-sec in"><h2 className="rz-mono">Credits</h2>{credits}</section>
      </div>}
      {entry && <div className="rz-portfolio-activity rz-cs-activity" aria-label="Project activity"><ProjectRewards portfolioSlug={slug} /></div>}
      {more.length > 0 && <section className="rz-cs-more" aria-label={`More from ${study?.client || artists[0]}`}>
        <h2>More from {study?.client || artists[0]}</h2>
        <div className="rz-cs-more-row">{more.map(m => <a key={m.slug} href={`/project/${m.slug}`}><img src={m.image} alt="" loading="lazy" /><b>{m.title}</b><span className="rz-mono">{[m.tag, m.date].filter(Boolean).join(' · ')}</span></a>)}</div>
      </section>}
      {entry && more.length === 0 && <RelatedProjects href={`/project/${slug}`} artist={entry.artist} categories={entry.categories || entry.tag} />}
      <section className="rz-cs-cta rz-spectral" data-palette="bloom">
        <p className="rz-mono">Your turn</p>
        <h2>Start a project like this</h2>
        <div className="rz-cs-actions"><a className="rz-pill" href={`/start?ref=${encodeURIComponent(slug)}`}>Start a project like this <ArrowRight aria-hidden /></a><a className="rz-pill rz-pill--glass" href={RHOZEOS_APP_BASE} target="_blank" rel="noopener noreferrer">Take it to RhozeOS <ArrowUpRight aria-hidden /></a></div>
      </section>
    </>}
  </article></Shell>;
}
