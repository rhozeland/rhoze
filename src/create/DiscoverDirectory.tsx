import { useEffect, useState } from 'react';
import { ArrowUpRight, Search, Shuffle, Coins, LayoutGrid, List, Clapperboard, Disc3, Megaphone, CalendarDays, Camera, Palette } from 'lucide-react';
import { Button } from '@/components/ui/button';
import DiscoverExplorer from './DiscoverExplorer';
import './discover-directory.css';
/** Archive filters; each maps to the `data-kind` on Discover work cards (lower case, spaces as dashes). */
const WORK_FILTERS = ['All', 'Music video', 'Release', 'Brand', 'Event', 'Photography', 'Artwork'];
const CHIP_ICON: Record<string, typeof LayoutGrid> = { All: LayoutGrid, 'Music video': Clapperboard, Release: Disc3, Brand: Megaphone, Event: CalendarDays, Photography: Camera, Artwork: Palette };

/** Discover is one page of work: search, category chips and layout, bridged to the static Work grid. */
export default function DiscoverDirectory() {
  const [query, setQuery] = useState(''), [category, setCategory] = useState('All');
  const [connectedOnly, setConnectedOnly] = useState(false);
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  useEffect(() => { document.getElementById('projectsGrid')?.classList.toggle('is-list', layout === 'list'); }, [layout]);
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.has('view')) { url.searchParams.delete('view'); history.replaceState(null, '', url.pathname + url.search + url.hash); } // old People / Open Calls links land on Work
    document.body.dataset.discoverView = 'work';
    document.body.dataset.discoverCoinFilter = connectedOnly ? 'connected' : 'all';
    window.dispatchEvent(new CustomEvent('rz-discover-work', { detail: { query, category: category === 'All' ? 'portfolio' : category.toLowerCase().replace(/\s+/g, '-'), connectedOnly } }));
    const input = document.getElementById('projectSearch') as HTMLInputElement | null;
    if (input) input.value = query;
  }, [query, category, connectedOnly]);
  return <section className="rz-discovery-hub">
    <div className="rz-discovery-top"><h1>Discover</h1><Button asChild><a href="/create.html?new=1">Create a project<ArrowUpRight size={15}/></a></Button></div>
    <div className="rz-discovery-search-row"><label className="rz-discovery-search"><Search size={17}/><input type="search" aria-label="Search work" placeholder="Search projects…" value={query} onChange={e => setQuery(e.target.value)}/></label><Button variant="outline" size="icon" aria-label="Shuffle projects" title="Shuffle projects" onClick={() => document.getElementById('shuffleToggle')?.click()}><Shuffle size={16}/></Button></div>
    <div className="rz-discovery-chips" role="group" aria-label="Work categories">{WORK_FILTERS.map(c => <Button key={c} variant="outline" aria-pressed={category === c} onClick={() => setCategory(c)}>{(() => { const I = CHIP_ICON[c]; return I ? <I size={18} strokeWidth={1.75} aria-hidden /> : null; })()}{c}</Button>)}<span className="rz-discovery-layout" role="group" aria-label="Archive layout"><Button variant="outline" size="icon" aria-label="Grid view" title="Grid view" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><LayoutGrid size={18} strokeWidth={1.75}/></Button><Button variant="outline" size="icon" aria-label="List view" title="List view" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={18} strokeWidth={1.75}/></Button></span><Button className="rz-discovery-coin-filter" variant="outline" aria-pressed={connectedOnly} onClick={() => setConnectedOnly(value => !value)}><Coins size={18} strokeWidth={1.75}/>Connected coin</Button></div>
    <details className="rz-discovery-explore"><summary>Globe & Flow</summary><DiscoverExplorer/></details>
  </section>;
}
