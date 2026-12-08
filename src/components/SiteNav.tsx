import { Fragment, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import AuthModal from "@/create/AuthModal";
import { RHOZEOS_APP_BASE } from "@/create/distribution";
import { BellPlus, Menu, X, MessageCircle, Plus, LayoutGrid, Gift, FolderKanban, Users, Info, Orbit, Search, SunMoon, CircleUser, LogOut } from "lucide-react";
import { hasTeamAccess } from "@/team/lib/adminRules";

// Shared header (design spec section 5). public/shared.js builds the same markup for static pages.
const ICON = { size: 20, strokeWidth: 1.75, "aria-hidden": true } as const;
const CREATE = "/create.html?new=1";
const SEARCH = "/discover.html?focus=search";
const switchTheme = () => {
  const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
  localStorage.setItem("theme-override", next);
  document.documentElement.classList.toggle("dark", next === "dark");
  window.dispatchEvent(new Event("theme-changed"));
};
type Props = { extra?: ReactNode; signIn?: () => void; signedIn?: boolean };
const links = [
  { href: "/discover.html", label: "Work", icon: LayoutGrid },
  { href: "/discover.html?view=open-calls", label: "Projects", icon: FolderKanban },
  { href: "/discover.html?view=people", label: "People", icon: Users },
  { href: "/rewards", label: "Rewards", icon: Gift },
  { href: "/about.html", label: "About", icon: Info },
];
export default function SiteNav({ extra, signIn, signedIn = false }: Props) {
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
    supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id;
      if (!uid) return;
      const meta = data.user?.user_metadata as any;
      const fallback = String(meta?.display_name || meta?.full_name || data.user?.email || "").split(/\s|@/)[0] || null;
      if (on && fallback) setName(fallback);
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", uid);
      const roles = (r ?? []).map((x) => x.role as string);
      if (on) setTeamRole(roles.includes("admin") ? "admin" : hasTeamAccess(roles) ? "employee" : null);
      const { data: c } = await (supabase as any).from("creator_directory").select("photo_url,display_name").eq("user_id", uid).maybeSingle();
      if (!on) return;
      setAvatar(c?.photo_url ?? null);
      if (c?.display_name) setName(String(c.display_name).split(/\s|@/)[0]);
    });
    return () => { on = false; };
  }, [hasSession, signIn]);
  useEffect(() => {
    if (!/^\/(?:index\.html)?$/.test(location.pathname) && !document.querySelector('script[data-rz-waitlist]')) {
      const script = document.createElement("script");
      script.src = "/waitlist-popup.js";
      script.setAttribute("data-rz-waitlist", "");
      document.head.appendChild(script);
    }
    if (!document.querySelector('script[data-rz-fx]')) {
      const script = document.createElement("script");
      script.src = "/rz-fx.js";
      script.setAttribute("data-rz-fx", "");
      document.head.appendChild(script);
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
    supabase.auth.getSession().then(({ data }) => setHasSession(!!data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setHasSession(!!s));
    return () => data.subscription.unsubscribe();
  }, [signIn]);
  useEffect(() => {
    // Saved choice first, then the device setting (same rule as shared.js).
    const saved = localStorage.getItem("theme-override");
    const dark = saved === "dark" || (saved !== "light" && window.matchMedia?.("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", !!dark);
  }, []);
  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 24);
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
    return path === target.pathname.replace(/\.html$/, "") && view === target.searchParams.get("view") ? "page" as const : undefined;
  };
  const startSignIn = () => { setOpen(false); if (signIn) signIn(); else setAuthOpen(true); };
  const signOut = () => { setOpen(false); supabase.auth.signOut(); };
  const brand = <a className="rz-brand" href="/" aria-label="Rhozeland home"><img className="rz-logo-l" src="/images/logo-black.webp" alt="" /><img className="rz-logo-d" src="/images/logo-white.webp" alt="" /><span>Rhozeland</span></a>;
  const account = isSignedIn
    ? !signIn && <div className="rz-acct">
        <a className="rz-ib" href="/me" aria-label="Profile">{avatar ? <img src={avatar} alt="" /> : <CircleUser {...ICON} />}</a>
        <div className="rz-acct-menu"><div>
          <a href="/me"><CircleUser size={16} strokeWidth={1.75} aria-hidden="true" />My profile</a>
          <a href="/messages"><MessageCircle size={16} strokeWidth={1.75} aria-hidden="true" />Messages</a>
          <a href="/submissions"><FolderKanban size={16} strokeWidth={1.75} aria-hidden="true" />My submissions</a>
          {teamRole && <a href="/team.html#/"><Users size={16} strokeWidth={1.75} aria-hidden="true" />{teamRole === "admin" ? "Admin" : "Team portal"}</a>}
          <button type="button" onClick={signOut}><LogOut size={16} strokeWidth={1.75} aria-hidden="true" />Sign out</button>
        </div></div>
      </div>
    : <button type="button" className="rz-hd-signin" onClick={startSignIn}>Sign in</button>;
  const sheetRows: { key: string; node: (i: number) => ReactNode }[] = [
    ...links.map(({ href, label, icon: Icon }) => ({ key: href, node: (i: number) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href={href} aria-current={current(href)} onClick={() => setOpen(false)}><Icon size={24} strokeWidth={1.75} aria-hidden="true" />{label}</a> })),
    { key: "waitlist", node: (i) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href="/#rhozeos-waitlist" onClick={() => setOpen(false)}><BellPlus size={24} strokeWidth={1.75} aria-hidden="true" />Join waitlist</a> },
    { key: "rhozeos", node: (i) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href={RHOZEOS_APP_BASE} target="_blank" rel="noopener"><Orbit size={24} strokeWidth={1.75} aria-hidden="true" />RhozeOS</a> },
    { key: "search", node: (i) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href={SEARCH}><Search size={24} strokeWidth={1.75} aria-hidden="true" />Search</a> },
    ...(isSignedIn ? [
      { key: "messages", node: (i: number) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href="/messages"><MessageCircle size={24} strokeWidth={1.75} aria-hidden="true" />Messages</a> },
      { key: "profile", node: (i: number) => <a className="rz-sheet-row" style={{ "--i": i } as CSSProperties} href="/me"><CircleUser size={24} strokeWidth={1.75} aria-hidden="true" />Profile</a> },
    ] : []),
    { key: "theme", node: (i) => <button type="button" className="rz-sheet-row" style={{ "--i": i } as CSSProperties} onClick={switchTheme}><SunMoon size={24} strokeWidth={1.75} aria-hidden="true" />Theme</button> },
    isSignedIn
      ? { key: "out", node: (i) => <button type="button" className="rz-sheet-row" style={{ "--i": i } as CSSProperties} onClick={signOut}><LogOut size={24} strokeWidth={1.75} aria-hidden="true" />Sign out</button> }
      : { key: "in", node: (i) => <button type="button" className="rz-sheet-row" style={{ "--i": i } as CSSProperties} onClick={startSignIn}><CircleUser size={24} strokeWidth={1.75} aria-hidden="true" />Sign in</button> },
  ];
  const tabs = [
    { href: "/discover.html", label: "Work", icon: LayoutGrid },
    { href: "/discover.html?view=open-calls", label: "Projects", icon: FolderKanban },
    { href: CREATE, label: "Create", icon: Plus },
    { href: "/messages", label: "Messages", icon: MessageCircle },
    { href: "/me", label: "Profile", icon: CircleUser },
  ];
  return <>
    <link rel="stylesheet" href="/site-nav.css" />
    <header className={`site-nav rz-hd${stuck ? " is-stuck" : ""}`}>
      {brand}
      <nav className="rz-hd-pill" aria-label="Primary">
        {links.map(({ href, label, icon: Icon }) => <a key={href} className="rz-ib" href={href} aria-label={label} data-tip={label} aria-current={current(href)}><Icon {...ICON} /></a>)}
        <span className="rz-hd-div" aria-hidden="true" />
        <a className="rz-ib" href={RHOZEOS_APP_BASE} target="_blank" rel="noopener" aria-label="RhozeOS" data-tip="RhozeOS"><Orbit {...ICON} /></a>
      </nav>
      <div className="rz-hd-right">
        {extra && <div className="rz-hd-extra">{extra}</div>}
        <a className="rz-ib" href={SEARCH} aria-label="Search" data-tip="Search"><Search {...ICON} /></a>
        <button type="button" className="rz-ib" aria-label="Switch theme" data-tip="Theme" onClick={switchTheme}><SunMoon {...ICON} /></button>
        {account}
        <a className="rz-hd-signin rz-hd-wl" href="/#rhozeos-waitlist" aria-label="Join waitlist"><BellPlus size={16} strokeWidth={1.75} aria-hidden="true" /><span>Join waitlist</span></a>
        <a className="rz-cta" href={CREATE} aria-label="Create a project"><Plus {...ICON} /><span>Create</span></a>
        <button type="button" className="rz-ib rz-hd-menu" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)}><Menu {...ICON} /></button>
      </div>
    </header>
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
