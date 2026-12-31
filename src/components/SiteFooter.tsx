import { LayoutGrid, ShoppingBag, Info, Instagram, Youtube, Music, Play, Orbit } from "lucide-react";

// Shared footer (design spec section 6). public/shared.js builds the same markup for static pages.
const ICON = { size: 20, strokeWidth: 1.75, "aria-hidden": true } as const;
const links = [
  { href: "/discover.html", label: "Work", icon: LayoutGrid },
  { href: "/shop", label: "Shop", icon: ShoppingBag },
  { href: "/about.html", label: "About", icon: Info },
];
const socials = [
  { href: "https://www.instagram.com/rhozeland/", label: "Instagram", icon: Instagram },
  { href: "https://www.youtube.com/@Rhozeland", label: "YouTube", icon: Youtube },
  { href: "https://www.tiktok.com/@rhozeland", label: "TikTok", icon: Music },
];

export default function SiteFooter() {
  // Release pages use the public app name. Other pages keep the existing footer label.
  const appLabel = typeof location !== "undefined" && /^\/release\//.test(location.pathname) ? "Rhoze" : "RhozeOS";
  return (
    <footer className="rz-ft">
      <div className="rz-ft-cols">
        <div>
          <a className="rz-brand" href="/" aria-label="Rhozeland home"><img className="rz-logo-l" src="/images/logo-black.webp" width={1099} height={1049} alt="" /><img className="rz-logo-d" src="/images/logo-white.webp" width={1099} height={1049} alt="" /><span>Rhozeland</span></a>
          <p className="rz-ft-mission">Toronto content house. Video and content for brands, artists and culture.</p>
        </div>
        <nav className="rz-ft-links" aria-label="Footer">
          {links.map(({ href, label, icon: Icon }) => <a key={href} href={href}><Icon {...ICON} />{label}</a>)}
          {/* Play and RhozeOS use the same icon row as Work, Shop, and About. */}
          <a href="/play"><Play {...ICON} />Play</a>
          <a href="https://rhozeland.app" target="_blank" rel="noopener"><Orbit {...ICON} />{appLabel}</a>
        </nav>
        <div className="rz-ft-contact">
          <div className="rz-ft-social">
            {socials.map(({ href, label, icon: Icon }) => <a key={href} className="rz-ib" href={href} target="_blank" rel="noopener" aria-label={label}><Icon {...ICON} /></a>)}
          </div>
          <a className="rz-ft-mail" href="mailto:collab@rhozeland.com">collab@rhozeland.com</a>
        </div>
      </div>
      <div className="rz-ft-bottom">
        <span className="rz-ft-copy">© 2026 Rhozeland</span>
        <a className="rz-ft-team" href="/team.html#/portal">Team</a>
      </div>
    </footer>
  );
}
