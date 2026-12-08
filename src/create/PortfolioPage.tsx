import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Shell } from "./shared";
import ProjectStory from "./ProjectStory";
import ReleasePrice, { formatReleasePrice } from "./ReleasePrice";
import ProjectMedia from './ProjectMedia';
import { ArrowLeft, Share2, Coins, Tag, Users, CircleCheck, CalendarDays, MessageCircle, Plus } from 'lucide-react';
import { ProjectHeroMedia, ProjectPills, archiveStatus } from './ProjectHero';
import { tokenPairingError, TOKEN_PAIRING_NOTICE } from "./token-pairing";
import "./portfolio.css";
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
    fetch('/portfolio-projects.json').then(r => { if (!r.ok) throw Error(); return r.json(); }).then((rows: Entry[]) => { if (active) setEntry(visiblePublic(rows).find(r => r.slug === slug) || null); }).catch(() => { if (active) setEntry(null); });
    supabase.from('creator_directory').select('slug,display_name,user_id').eq('is_public', true).eq('approved', true).not('user_id', 'is', null).then(({ data }) => {
      const names: Record<string, string | null> = {};
      for (const p of data || []) { const key = p.display_name.normalize('NFC').trim().toLowerCase(); names[key] = Object.prototype.hasOwnProperty.call(names, key) ? null : p.slug; }
      if (active) setProfiles(names);
    });
    return () => { active = false; };
  }, [slug]);
  useEffect(() => { if (entry) document.title = `${entry.title} — Project archive | Rhozeland`; }, [entry]);
  const artists = entry ? entry.artist.split(',').map(n => n.trim()).filter(Boolean) : [];
  const profileOf = (name: string) => profiles[name.normalize('NFC').trim().toLowerCase()];
  const creatorSlug = artists.map(profileOf).find(Boolean);
  return <Shell className="rz-release-view"><article className="rz-portfolio rz-ws-dark rz-archive-dark rz-pp">
    <div className="rz-pp-top">
      <Button variant="ghost" asChild><a href="/discover.html" onClick={e => { try { const ref = document.referrer ? new URL(document.referrer) : null; if (ref && ref.origin === location.origin && /^\/discover/.test(ref.pathname) && history.length > 1) { e.preventDefault(); history.back(); } } catch { /* fall through to link */ } }}><ArrowLeft size={18} /> Discover</a></Button>
      {entry && <div className="rz-portfolio-tools"><PortfolioHeart slug={slug} corner /><Button variant="outline" size="icon" className="rz-portfolio-share" aria-label={shared ? 'Link copied' : 'Share project'} title={shared ? 'Link copied' : 'Share project'} onClick={share}><Share2 size={18} /></Button>{admin && <Button variant="outline" onClick={() => setEditing(!editing)}>{editing ? 'Close editor' : 'Edit project record'}</Button>}</div>}
    </div>
    {entry === undefined ? <p>Loading project…</p> : !entry ? <h1>Project not found</h1> : <>
      <ProjectHeroMedia title={entry.title} loopKey={slug}>{(entry.image || entry.source_url) && <ProjectMedia key={slug} links={[entry.source_url]} cover={entry.image} title={entry.title} />}</ProjectHeroMedia>
      <header className="rz-pp-head">
        <h1>{entry.title}</h1>
        <p className="rz-pp-by">{artists.map((name, i) => { const profile = profileOf(name); return <span key={name}>{i > 0 && ' · '}{profile ? <a href={`/creator/${profile}`}>{name}</a> : name}</span>; })}</p>
        <ProjectPills pills={[[Tag, entry.tag], [Users, artists.length > 1 && `${artists.length} collaborators`], [CircleCheck, archiveStatus(entry.tag, entry.date)], [CalendarDays, entry.date]]} />
      </header>
      {editing && <section className="rz-ws"><h2>Edit project record</h2>{([['story', 'The story'], ['cultural_context', 'Cultural context'], ['rhozeland_contribution', "Rhozeland's contribution"]] as const).map(([key, label]) => <label key={key}>{label}<textarea className="rz-in" rows={4} value={details[key]} onChange={e => setDetails({ ...details, [key]: e.target.value })} /></label>)}<label>Solana contract address<input className="rz-in" value={details.coin_mint} onChange={e => setDetails({ ...details, coin_mint: e.target.value })} /></label><label>Ticker<input className="rz-in" value={details.coin_ticker} onChange={e => setDetails({ ...details, coin_ticker: e.target.value.toUpperCase() })} /></label><p className="rz-note">{TOKEN_PAIRING_NOTICE}</p><Button variant="outline" disabled={busy} onClick={saveDetails}>{busy ? 'Saving…' : 'Save project record'}</Button>{error && <p role="alert">{error}</p>}</section>}
      <div className="rz-portfolio-body"><div className="rz-portfolio-narrative"><PublicProjectCanvas>
        <section><h2>About the project</h2><p>{entry.title} is a {entry.tag.toLowerCase()} by {entry.artist}{entry.date ? `, released in ${entry.date}` : ''}, featured in the Rhozeland portfolio.</p></section>
        <ProjectStory story={saved} />
        {!saved.rhozeland_contribution && <section><h2>Rhozeland's contribution</h2><p className="text-muted-foreground">Detailed production credits and the project's story have not been documented here yet.</p></section>}
      </PublicProjectCanvas></div><aside className="rz-portfolio-sidebar">
        <section className="rz-pp-side" aria-label="Collaborators">
          <h2>Collaborators</h2>
          <ul className="rz-pp-people">{artists.map(name => { const profile = profileOf(name); return <li key={name}><i aria-hidden="true">{name.charAt(0).toUpperCase()}</i><span>{profile ? <a href={`/creator/${profile}`}>{name}</a> : name}</span></li>; })}</ul>
          {creatorSlug
            ? <a className="rz-pp-cta" href={`/creator/${creatorSlug}`}><MessageCircle size={18} strokeWidth={1.75} aria-hidden /> Message the creator</a>
            : <a className="rz-pp-cta" href="/create.html?new=1"><Plus size={18} strokeWidth={1.75} aria-hidden /> Create a project</a>}
          {saved.coin_mint && <p><Coins size={14} aria-hidden style={{ display: 'inline', verticalAlign: '-2px', marginRight: 6 }} />Holders of {saved.coin_ticker ? `$${saved.coin_ticker}` : 'the project coin'} unlock this project's exclusive workspace. Backing moves to RhozeOS.</p>}
          {saved.coin_mint && <a className="link-quiet" href="/about.html#rhozeos">Backers (via RhozeOS)</a>}
          {!saved.coin_mint && admin && <Button size="sm" variant="outline" style={{ marginTop: 12 }} onClick={() => setEditing(true)}>Attach a coin</Button>}
        </section>
        <div className="rz-portfolio-activity" aria-label="Project activity"><ProjectRewards portfolioSlug={slug} /></div>
      </aside></div>
      <RelatedProjects href={`/project/${slug}`} artist={entry.artist} categories={entry.categories || entry.tag} />
    </>}
  </article></Shell>;
}
