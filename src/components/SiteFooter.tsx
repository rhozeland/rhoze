import { LayoutGrid, FolderKanban, Users, Gift, ShoppingBag, Info, ArrowUpRight, Instagram, Youtube, Music } from "lucide-react";
import { RHOZEOS_APP_BASE } from "@/create/distribution";

// Shared footer (design spec section 6). public/shared.js builds the same markup for static pages.
const ICON = { size: 20, strokeWidth: 1.75, "aria-hidden": true } as const;
const links = [
  { href: "/discover.html", label: "Work", icon: LayoutGrid },
  { href: "/discover.html?view=open-calls", label: "Projects", icon: FolderKanban },
  { href: "/discover.html?view=people", label: "People", icon: Users },
  { href: "/rewards", label: "Rewards", icon: Gift },
  { href: "/shop", label: "Shop", icon: ShoppingBag },
  { href: "/about.html", label: "About", icon: Info },
];
const socials = [
  { href: "https://www.instagram.com/rhozeland/", label: "Instagram", icon: Instagram },
  { href: "https://www.youtube.com/@Rhozeland", label: "YouTube", icon: Youtube },
  { href: "https://www.tiktok.com/@rhozeland", label: "TikTok", icon: Music },
];

export default function SiteFooter() {
  return (
    <footer className="rz-ft">
      <div className="rz-ft-cols">
        <div>
          <a className="rz-brand" href="/" aria-label="Rhozeland home"><img className="rz-logo-l" src="/images/logo-black.webp" width={1099} height={1049} alt="" /><img className="rz-logo-d" src="/images/logo-white.webp" width={1099} height={1049} alt="" /><span>Rhozeland</span></a>
          <p className="rz-ft-mission">Toronto creative house for independent artists and brands.</p>
        </div>
        <nav className="rz-ft-links" aria-label="Footer">
          {links.map(({ href, label, icon: Icon }) => <a key={href} href={href}><Icon {...ICON} />{label}</a>)}
          <a href="https://rhozeland-project-atlas.lovable.app" target="_blank" rel="noopener"><ArrowUpRight {...ICON} />Our app</a>
        </nav>
        <div className="rz-ft-contact">
          <div className="rz-ft-social">
            {socials.map(({ href, label, icon: Icon }) => <a key={href} className="rz-ib" href={href} target="_blank" rel="noopener" aria-label={label}><Icon {...ICON} /></a>)}
          </div>
          <a className="rz-ft-mail" href="mailto:collab@rhozeland.com">collab@rhozeland.com</a>
        </div>
      </div>
      <div className="rz-ft-bottom">
        <a className="rz-room" href={RHOZEOS_APP_BASE} target="_blank" rel="noopener">Rhozeland → RhozeOS</a>
        <span className="rz-ft-copy">© 2026 Rhozeland</span>
        <a className="rz-ft-team" href="/team.html#/portal">Team</a>
        <p className="rz-ft-legal">Nothing on this site is an offer to sell securities or a promise of returns. Token and backing features are experimental, run on Solana DevNet during development, and are subject to legal review before launch.</p>
      </div>
    </footer>
  );
}
