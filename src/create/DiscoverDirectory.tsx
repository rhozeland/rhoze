import { useEffect, useState } from 'react';
import { ArrowUpRight, Search, Shuffle, LayoutGrid, List, Clapperboard, Megaphone, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import DiscoverExplorer from './DiscoverExplorer';
import './discover-directory.css';
/** One set of pills for the Work grid: All, plus the three public categories. */
const WORK_FILTERS = [
  { id: 'portfolio', label: 'All', icon: LayoutGrid },
  { id: 'commercials', label: 'Commercials', icon: Megaphone },
  { id: 'music-videos', label: 'Music Videos', icon: Clapperboard },
  { id: 'events', label: 'Events & Experiences', icon: CalendarDays },
];

/** Discover is one page of work: search, category chips and layout, bridged to the static Work grid. */
export default function DiscoverDirectory() {
  const [query, setQuery] = useState(''), [category, setCategory] = useState('portfolio');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  useEffect(() => { document.getElementById('projectsGrid')?.classList.toggle('is-list', layout === 'list'); }, [layout]);
  useEffect(() => {
    const url = new URL(location.href);
    if (url.searchParams.has('view')) { url.searchParams.delete('view'); history.replaceState(null, '', url.pathname + url.search + url.hash); } // old People / Open Calls links land on Work
    document.body.dataset.discoverView = 'work';
    document.body.dataset.discoverCoinFilter = 'all';
    window.dispatchEvent(new CustomEvent('rz-discover-work', { detail: { query, category, connectedOnly: false } }));
    const input = document.getElementById('projectSearch') as HTMLInputElement | null;
    if (input) input.value = query;
  }, [query, category]);
  return <section className="rz-discovery-hub">
    <div className="rz-discovery-top"><h1>Discover</h1><Button asChild><a href="/create.html?new=1">Create a project<ArrowUpRight size={15}/></a></Button></div>
    <div className="rz-discovery-search-row"><label className="rz-discovery-search"><Search size={17}/><input type="search" aria-label="Search work" placeholder="Search projects…" value={query} onChange={e => setQuery(e.target.value)}/></label><Button variant="outline" size="icon" aria-label="Shuffle projects" title="Shuffle projects" onClick={() => document.getElementById('shuffleToggle')?.click()}><Shuffle size={16}/></Button></div>
    <div className="rz-discovery-chips" role="group" aria-label="Work categories">{WORK_FILTERS.map(c => { const I = c.icon; return <Button key={c.id} variant="outline" aria-pressed={category === c.id} onClick={() => setCategory(c.id)}><I size={18} strokeWidth={1.75} aria-hidden />{c.label}</Button>; })}<span className="rz-discovery-layout" role="group" aria-label="Archive layout"><Button variant="outline" size="icon" aria-label="Grid view" title="Grid view" aria-pressed={layout === 'grid'} onClick={() => setLayout('grid')}><LayoutGrid size={18} strokeWidth={1.75}/></Button><Button variant="outline" size="icon" aria-label="List view" title="List view" aria-pressed={layout === 'list'} onClick={() => setLayout('list')}><List size={18} strokeWidth={1.75}/></Button></span></div>
    <details className="rz-discovery-explore"><summary>Globe & Flow</summary><DiscoverExplorer/></details>
  </section>;
}
