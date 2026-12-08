import { useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import AuthModal from "@/create/AuthModal";
import { Button } from "@/components/ui/button";
import { Menu, X, MessageSquare, Plus, Compass, Gift, FolderOpen, Users, Info } from "lucide-react";
import { hasTeamAccess } from "@/team/lib/adminRules";

type Props = { extra?: ReactNode; signIn?: () => void; signedIn?: boolean };
const links = [
  { href: "/discover.html", label: "Work", icon: Compass },
  { href: "/discover.html?view=open-calls", label: "Projects", icon: FolderOpen },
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
  const [menuOpen, setMenuOpen] = useState(false);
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
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menuOpen]);
  useEffect(() => {
    if (!document.querySelector('script[data-rz-waitlist]')) {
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
  const active = typeof window === "undefined" ? "" : window.location.pathname;
  const activeView = new URLSearchParams(window.location.search).get("view");
  const items = links.map(({ href, label, icon: Icon }) => {
    const target = new URL(href, window.location.origin);
    const isActive = active === target.pathname && activeView === target.searchParams.get("view");
    return <a key={href} href={href} aria-current={isActive ? "page" : undefined}><Icon size={15} aria-hidden="true" />{label}</a>;
  });
  const create = <a className="sn-create" href="/create.html?new=1"><Plus size={14} aria-hidden="true" />Create a project</a>;
  const account = signIn
    ? !signedIn && <Button type="button" variant="outline" className="sn-signin" onClick={signIn}>Sign in</Button>
    : hasSession
      ? <div className="nav-auth-wrap" onMouseEnter={() => setMenuOpen(true)} onMouseLeave={() => setMenuOpen(false)} onFocus={() => setMenuOpen(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setMenuOpen(false); }}>
          <div className="nav-auth" role="group" aria-label="Your Rhozeland account">
            <a className="nav-auth-chip nav-auth-chip--icon" href="/messages" aria-label="Messages" title="Messages"><MessageSquare size={16} aria-hidden="true" /></a>
            <a href="/me" className="nav-auth-identity" title="Your profile" aria-label="My profile" aria-expanded={menuOpen}>
              <span className="nav-auth-avatar" aria-hidden="true">{avatar ? <img src={avatar} alt="" /> : (name ? name.charAt(0).toUpperCase() : "☺")}</span>
              <span className="nav-auth-name">{name || "You"}</span>
            </a>
          </div>
          {menuOpen && <div className="sn-menu" role="menu" onClick={(e) => e.stopPropagation()}>
            <a href="/me" role="menuitem">My profile</a>
            <a href="/submissions" role="menuitem">My submissions</a>
            {teamRole && <a href="/team.html#/" role="menuitem">{teamRole === "admin" ? "Admin" : "Team portal"}</a>}
            <Button type="button" variant="ghost" role="menuitem" onClick={() => supabase.auth.signOut()}>Sign out</Button>
          </div>}
        </div>
      : !signedIn && <Button type="button" variant="outline" className="sn-signin" onClick={() => { setOpen(false); setAuthOpen(true); }}>Sign in</Button>;
  return <>
    <link rel="stylesheet" href="/site-nav.css" />
    <nav className="site-nav" aria-label="Primary">
      <a className="sn-brand" href="/" aria-label="Rhozeland home"><img src="/images/logo-white.webp" alt="" /><span>Rhozeland</span></a>
      <div className="sn-links">{items}</div>
      <div className="sn-extra">{extra}{account}{create}</div>
      <Button type="button" variant="ghost" size="icon" className="sn-toggle" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={20} /> : <Menu size={20} />}</Button>
    </nav>
    <div className={`sn-mobile${open ? " open" : ""}`} aria-hidden={!open}>
      {open && <>{items}{account}{create}</>}
    </div>
    {authOpen && <AuthModal action="" intro="Sign in to save creators, message them and manage your projects." redirectTo={`${window.location.origin}/me`} onClose={() => setAuthOpen(false)} onDone={() => { setAuthOpen(false); window.location.href = "/me"; }} />}
  </>;
}
