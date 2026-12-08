import "./create.css";
import "./rz-paper.css";
import SiteNav from "@/components/SiteNav";
import ThemeToggle from '@/components/ThemeToggle';

export type Milestone = { id: string; title: string; deliverable: string; amount_cents: number };

export const money = (cents: number) =>
  (cents / 100).toLocaleString("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: cents % 100 ? 2 : 0 });

export const uid = () => (crypto?.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));

export function Shell({ children, right, className = "" }: { children: React.ReactNode; right?: React.ReactNode; className?: string }) {
  return (
    <div className={`rz-flow ${className}`}>
      <SiteNav />
      <main className="rz-stage">{right && <div className="rz-subnav">{right}</div>}{children}</main>
      <footer className="rz-footer">
        <span>© 2026 Rhozeland</span> · <a href="/discover.html">Discover</a> · <a href="/create.html">Create</a> · <a href="/rewards">Rewards</a> · <a href="/about.html">Our story</a> · <a href="/waitlist">Join the waitlist</a> · <a href="https://rhozeland-project-atlas.lovable.app">Our app</a> · <a href="mailto:collab@rhozeland.com">Project inquiries</a>
        <ThemeToggle />
        <small className="block w-full opacity-60">Nothing on this site is an offer to sell securities or a promise of returns. Token and backing features are experimental, run on Solana DevNet during development, and are subject to legal review before launch.</small>
      </footer>
    </div>
  );
}
