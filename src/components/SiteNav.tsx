import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { waitForAuthReady } from "@/integrations/supabase/auth-ready";
import AuthModal from "@/create/AuthModal";
import { Menu, X, MessageCircle, Plus, LayoutGrid, FolderKanban, Users, Info, CircleUser, LogOut, ShoppingBag } from "lucide-react";
import { hasTeamAccess } from "@/team/lib/adminRules";
import { GlassNav } from "@/design/GlassNav";
import { GlassSurface } from "@/design/GlassSurface";

// Shared header (design spec section 5). public/shared.js builds the same markup for static pages.
const ICON = { size: 20, strokeWidth: 1.75, "aria-hidden": true } as const;
const CREATE = "/create.html?new=1";
type Props = { extra?: ReactNode; signIn?: () => void; signedIn?: boolean; flux?: boolean };
// Work, Shop and About. The podcast lives on the About page. RhozeOS stays in the footer, not this bar.
const links = [
  { href: "/discover.html", label: "Work", icon: LayoutGrid },
  { href: "/shop", label: "Shop", icon: ShoppingBag },
  { href: "/about.html", label: "About", icon: Info },
];
export default function SiteNav({ extra, signIn, signedIn = false, flux = false }: Props) {
  const [open, setOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [stuck, setStuck] = useState(false);
  const [teamRole, setTeamRole] = useState<"admin" | "employee" | null>(null);
  useEffect(() => {
    if (signIn || !hasSession) { setAvatar(null); setName(null); setTeamRole(null); return; }
    let on = true;
    // Paint the last known photo immediately so the generic icon never sits in for a signed-in person.
    try {
      const cachedPhoto = sessionStorage.getItem("rz-nav-avatar");
      const cachedName = sessionStorage.getItem("rz-nav-name");
      if (cachedPhoto) setAvatar(cachedPhoto);
      if (cachedName) setName(cachedName);
    } catch { /* private mode */ }
    waitForAuthReady().then(() => supabase.auth.getSession()).then(async ({ data }) => {
      const user = data.session?.user;
      const uid = user?.id;
      if (!uid) return;
      const meta = user?.user_metadata as any;
      const fallback = String(meta?.display_name || meta?.full_name || user?.email || "").split(/\s|@/)[0] || null;
      if (on && fallback) setName(fallback);
      const [{ data: r }, { data: c }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", uid),
        (supabase as any).from("creator_directory").select("photo_url,display_name").eq("user_id", uid).maybeSingle(),
      ]);
      if (!on) return;
      const roles = (r ?? []).map((x) => x.role as string);
      setTeamRole(roles.includes("admin") ? "admin" : hasTeamAccess(roles) ? "employee" : null);
      setAvatar(c?.photo_url ?? null);
      if (c?.display_name) setName(String(c.display_name).split(/\s|@/)[0]);
      try {
        if (c?.photo_url) sessionStorage.setItem("rz-nav-avatar", c.photo_url); else sessionStorage.removeItem("rz-nav-avatar");
        if (c?.display_name || fallback) sessionStorage.setItem("rz-nav-name", String(c?.display_name || fallback));
      } catch { /* private mode */ }
    });
    return () => { on = false; };
  }, [hasSession, signIn]);
  useEffect(() => {
    if (!document.querySelector('script[data-rz-fx]')) {
      const script = document.createElement("script");
      script.src = "/rz-fx.js";
      script.setAttribute("data-rz-fx", "");
      document.head.appendChild(script);
    }
    if (!document.querySelector('script[src="/rz-liquid.js"]')) {
      const liquid = document.createElement("script");
      liquid.src = "/rz-liquid.js";
      liquid.defer = true;
      liquid.setAttribute("data-rz-liquid", "");
      document.head.appendChild(liquid);
    }
    if (!document.querySelector('script[src="/project-view.js"]')) {
      const script = document.createElement("script");
      script.src = "/project-view.js";
      document.head.appendChild(script);
    }
    let embedded = new URLSearchParams(window.location.search).get("embed") === "1";
    try { embedded = embedded || window.self !== window.top; } catch { embedded = true; }
    document.documentElement.classList.toggle("site-embedded", embedded);
  }, []);
  useEffect(() => {
    if (signIn) return;
    waitForAuthReady().then(() => supabase.auth.getSession()).then(({ data }) => setHasSession(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setHasSession(!!s));
    return () => data.subscription.unsubscribe();
  }, [signIn]);
  useEffect(() => {
    // One bright look for everyone; no light/dark switch on public pages (same rule as shared.js).
    if (!location.pathname.startsWith("/team")) document.documentElement.classList.remove("dark"); // the team portal keeps its own switch
  }, []);
  useEffect(() => {
    // Glass while the bar is still on the opening picture. A solid pill once that picture is gone.
    const onScroll = () => {
      const hero = document.querySelector<HTMLElement>(".pub-hero");
      setStuck(hero ? window.scrollY > hero.offsetHeight - 80 : window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    if (!open) return;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => { document.documentElement.style.overflow = ""; document.removeEventListener("keydown", onKey); };
  }, [open]);
  const isSignedIn = signIn ? signedIn : hasSession;
  useEffect(() => {
    document.documentElement.classList.toggle("rz-has-tabbar", isSignedIn);
    return () => document.documentElement.classList.remove("rz-has-tabbar");
  }, [isSignedIn]);
  const current = (href: string) => {
    const target = new URL(href, window.location.origin);
    const path = window.location.pathname.replace(/\/$/, "").replace(/\.html$/, "");
    const view = new URLSearchParams(window.location.search).get("view");
    if (target.pathname === "/podcast" && (path === "/podcast" || path.startsWith("/podcast/"))) return "page" as const;
    // /work and /discover.html are the same page, so Work stays the solid item on both.
    const work = target.pathname === "/discover.html" || target.pathname === "/discover";
    if (work && (path === "/work" || path === "/discover") && view === target.searchParams.get("view")) return "page" as const;
    return path === target.pathname.replace(/\.html$/, "") && view === target.searchParams.get("view") ? "page" as const : undefined;
  };
  const startSignIn = () => { setOpen(false); if (signIn) signIn(); else setAuthOpen(true); };
  const signOut = () => { setOpen(false); supabase.auth.signOut(); };
  const brand = <a className="rz-brand" href="/" aria-label="Rhozeland home"><img className="rz-logo-l" src="/images/logo-black.webp" width={1099} height={1049} alt="" /><img className="rz-logo-d" src="/images/logo-white.webp" width={1099} height={1049} alt="" /><span>Rhozeland</span></a>;
  const account = isSignedIn
    ? !signIn && <div className="rz-acct">
        <a className="rz-ib" href="/me" aria-label="Profile">{avatar ? <img src={avatar} alt="" /> : <span className="rz-avatar-fallback" aria-hidden="true">{(name || "You").charAt(0).toUpperCase()}</span>}</a>
        <div className="rz-acct-menu"><div>
          <a href="/me"><CircleUser size={16} strokeWidth={1.75} aria-hidden="true" />My profile</a>
          <a href={CREATE}><Plus size={16} strokeWidth={1.75} aria-hidden="true" />Start a project</a>
          <a href="/messages"><MessageCircle size={16} strokeWidth={1.75} aria-hidden="true" />Messages</a>
          <a href="/submissions"><FolderKanban size={16} strokeWidth={1.75} aria-hidden="true" />My submissions</a>
          {teamRole && <a href="/team.html#/"><Users size={16} strokeWidth={1.75} aria-hidden="true" />{teamRole === "admin" ? "Admin" : "Team portal"}</a>}
          <button type="button" onClick={signOut}><LogOut size={16} strokeWidth={1.75} aria-hidden="true" />Sign out</button>
        </div></div>
      </div>
    : <div className="rz-acct"><a className="rz-ib" href="/me" aria-label="Sign in"><CircleUser {...ICON} /></a></div>;
  const sheetRows: { key: string; node: (i: number) => ReactNode }[] = [
    ...links.map(({ href, label, icon: Icon }) => ({ key: href, node: (i: number) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href={href} aria-current={current(href)} onClick={() => setOpen(false)}><Icon size={24} strokeWidth={1.75} aria-hidden="true" />{label}</a> })),
    { key: "start", node: (i) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href="/start" onClick={() => setOpen(false)}><Plus size={24} strokeWidth={1.75} aria-hidden="true" />Start a project</a> },
    { key: "submissions", node: (i) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href="/submissions"><FolderKanban size={24} strokeWidth={1.75} aria-hidden="true" />My submissions</a> },
    ...(isSignedIn ? [
      { key: "profile", node: (i: number) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href="/me"><CircleUser size={24} strokeWidth={1.75} aria-hidden="true" />Profile</a> },
    ] : []),
    isSignedIn
      ? { key: "out", node: (i) => <button type="button" className="rz-sheet-row" style={{ "--i": i } as CSSProperties} onClick={signOut}><LogOut size={24} strokeWidth={1.75} aria-hidden="true" />Sign out</button> }
      : { key: "in", node: (i) => <button type="button" className="rz-sheet-row" style={{ "--i": i } as CSSProperties} onClick={startSignIn}><CircleUser size={24} strokeWidth={1.75} aria-hidden="true" />Sign in</button> },
  ];
  const tabs = [
    { href: "/discover.html", label: "Work", icon: LayoutGrid },
    { href: "/about.html", label: "About", icon: Info },
    { href: CREATE, label: "Create", icon: Plus },
    { href: "/messages", label: "Messages", icon: MessageCircle },
    { href: "/me", label: "Profile", icon: CircleUser },
  ];
  const barClass = `site-nav rz-hd${stuck ? " is-stuck" : ""}`;
  // Flux pages wear the frosted bar. Every other page keeps the shared header as it is.
  const bar = (children: ReactNode) => flux
    ? <GlassSurface as="header" className={barClass}>{children}</GlassSurface>
    : <header className={barClass}>{children}</header>;
  return <>
    <link rel="stylesheet" href="/site-nav.css" />
    {bar(<>
      {brand}
      {flux
        ? <GlassNav items={links.map(({ href, label, icon: Icon }) => ({ href, label, current: current(href) === "page", icon: <Icon size={16} strokeWidth={1.75} aria-hidden /> }))} />
        : <nav className="rz-hd-pill" aria-label="Primary">
            {links.map(({ href, label, icon: Icon }) => <a key={href} className="rz-ib rz-ib-text" href={href} aria-label={label} aria-current={current(href)}><Icon {...ICON} /><span className="rz-nav-label">{label}</span></a>)}
          </nav>}
      <div className="rz-hd-right">
        {extra && <div className="rz-hd-extra">{extra}</div>}
        {account}
        <a className="rz-cta" href="/start" aria-label="Start a project"><Plus {...ICON} /><span>Start a project</span></a>
        <button type="button" className="rz-ib rz-hd-menu" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu {...ICON} /></button>
      </div>
    </>)}
    {open && <div className="rz-sheet open" role="dialog" aria-modal="true" aria-label="Menu">
      <button type="button" className="rz-sheet-bg" aria-label="Close menu" onClick={() => setOpen(false)} />
      <div className="rz-sheet-panel">
        <div className="rz-sheet-top">{brand}<button type="button" className="rz-ib" aria-label="Close menu" onClick={() => setOpen(false)}><X {...ICON} /></button></div>
        {sheetRows.map((row, i) => <Fragment key={row.key}>{row.node(i)}</Fragment>)}
      </div>
    </div>}
    {isSignedIn && <nav className="rz-tabbar" aria-label="Quick navigation">
      {tabs.map(({ href, label, icon: Icon }) => <a key={href} href={href} aria-current={current(href)}><Icon {...ICON} /><span>{label}</span></a>)}
    </nav>}
    {authOpen && <AuthModal action="" intro="Sign in to save creators, message them and manage your projects." redirectTo={`${window.location.origin}/me`} onClose={() => setAuthOpen(false)} onDone={() => { setAuthOpen(false); window.location.href = "/me"; }} />}
  </>;
}
