import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import "./portal-shell.css";
import "./team-portal.css";
import { useAuth } from "../lib/auth";
import {
  LayoutDashboard, Users, BookOpen,
  Shield, LogOut, Calendar,
  FolderKanban, Package, Clock, Wallet,
  ExternalLink, PanelLeftClose, PanelLeftOpen, Menu, X, Newspaper } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useEffect, useState } from "react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { AccentPicker } from "@/components/AccentPicker";
import { canAccessSection, loadSectionAccess } from "../lib/access";
import NotificationBell from "./NotificationBell";
import { PortalErrorBoundary } from "./PortalFallback";
import WhatsNew from "./WhatsNew";
import StaffCompletionPrompt from "./StaffCompletionPrompt";

const nav = [
  { to: "/", label: "Today", icon: LayoutDashboard, end: true },
  { to: "/huddle", label: "Huddle", icon: Users },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/content-days", label: "Content sessions", icon: Calendar },
  { to: "/time", label: "Time", icon: Clock },
  { to: "/finance", label: "Finance", icon: Wallet },
  { to: "/crm", label: "CRM", icon: Users },
  { to: "/directory", label: "Directory", icon: Calendar },
  { to: "/docs", label: "Docs", icon: BookOpen },
];

const adminNav = [
  { to: "/team-admin", label: "Team admin", icon: Shield },
  { to: "/site-content", label: "Site content", icon: Newspaper },
  { to: "/payouts", label: "Payouts", icon: Package },
  { to: "/waitlist", label: "Waitlist", icon: Users },
];

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    "flex items-center gap-3 px-3 py-2 rounded-md transition-colors text-sm",
    isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent",
  );
}

function collapsedNavClass({ isActive }: { isActive: boolean }) {
  return cn(
    "flex items-center justify-center h-9 w-9 mx-auto rounded-md transition-colors",
    isActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground hover:bg-accent",
  );
}

export default function TeamLayout() {
  const { user, isAdmin, department, signOut, loading } = useAuth();
  const preview = import.meta.env.DEV && typeof window !== "undefined" && window.location.hash.includes("preview=1");
  // Finance stays off the sidebar until the allowlist says this person may open the books.
  const { data: financeAccess } = useQuery({
    queryKey: ["finance-access", user?.id],
    enabled: !!user?.id && !preview,
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc("finance_my_access");
      if (error) return { role: null, has_owner: true };
      return data as { role: string | null; has_owner: boolean };
    },
  });
  // Admins without a finance grant do not see the books. The first owner is assigned in SQL, not claimed here.
  const showFinance = preview || !!financeAccess?.role;
  // Keep the local sample preview on the address when moving between portal pages.
  const navTo = (to: string) => (preview ? `${to}${to.includes("?") ? "&" : "?"}preview=1` : to);
  const accessMap = loadSectionAccess();
  const visibleNav = nav.filter((n) => n.to === "/finance" ? showFinance : canAccessSection(n.to, { isAdmin, department }, accessMap));
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("team-sidebar-collapsed") === "1";
  });
  // Mobile drawer is separate state — sidebar collapse only applies on md+.
  const [mobileOpen, setMobileOpen] = useState(false);
  // Admin links stay folded until someone opens them, so Waitlist is not pushed off the screen.
  const [adminOpen, setAdminOpen] = useState(false);
  const sidebarCollapsed = collapsed && !mobileOpen;
  // Close the drawer whenever the route changes.
  useEffect(() => { setMobileOpen(false); window.scrollTo(0, 0); }, [location.pathname]);
  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileOpen]);
  useEffect(() => {
    localStorage.setItem("team-sidebar-collapsed", collapsed ? "1" : "0");
  }, [collapsed]);

  const { data: profile } = useQuery({
    queryKey: ["my-profile-nav", user?.id],
    enabled: !!user?.id && !loading,
    retry: 3,
    refetchOnMount: "always",
    queryFn: async () => {
      if (!user) return null;
      const { data, error } = await supabase
        .from("profiles")
        .select("avatar_url, display_name")
        .eq("id", user.id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("Profile is still loading");
      return data;
    },
  });

  const accountLabel = (() => {
    const name = (profile?.display_name || user?.email || "").trim();
    if (!name) return "Account";
    const first = name.split(/[\s@]/)[0];
    return `${first}'s Account`;
  })();
  const initials = (profile?.display_name || user?.email || (preview ? "Alex Rivera" : "A"))
    .trim()
    .charAt(0)
    .toUpperCase();

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  // Embedded mode: the portal is rendered inside the main site's inline section
  // viewer. Drop the sidebar shell entirely and present every section as a
  // compact tab strip + bounded panel so it reads as one unified dashboard.
  const embedded = (() => {
    if (typeof window === "undefined") return false;
    try {
      if (new URLSearchParams(window.location.search).get("embed") === "1") return true;
      return window.self !== window.top;
    } catch {
      return true; // cross-origin frame access throws — we're embedded
    }
  })();

  if (embedded) {
    const tabs = [...visibleNav, ...(isAdmin ? adminNav : [])];
    return (
      <div className="bg-background text-foreground">
        <div className="mx-auto max-w-6xl px-3 sm:px-4 py-3 space-y-3">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1 pb-0.5">
            <NavLink
              to={navTo("/settings")}
              className={({ isActive }) =>
                cn(
                  "shrink-0 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-medium transition-colors",
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground hover:bg-accent",
                )
              }
              title={accountLabel}
            >
              <Avatar className="h-4 w-4">
                {profile?.avatar_url ? <AvatarImage src={profile.avatar_url} alt="" /> : null}
                <AvatarFallback className="text-[8px]">{initials}</AvatarFallback>
              </Avatar>
              <span className="hidden sm:inline">Account</span>
            </NavLink>
            <span className="shrink-0 h-4 w-px bg-border" />
            {tabs.map((n) => (
              <NavLink
                key={n.to}
                to={navTo(n.to)}
                end={(n as { end?: boolean }).end}
                className={({ isActive }) =>
                  cn(
                    "shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:text-foreground hover:bg-accent",
                  )
                }
              >
                <n.icon size={13} />
                {n.label}
              </NavLink>
            ))}
            <span className="ml-auto shrink-0"><NotificationBell /></span>
          </div>
          <div className="rounded-xl border border-border bg-card overflow-hidden">
            <div className="max-h-[72vh] overflow-y-auto p-3 sm:p-5">
              <PortalErrorBoundary key={location.pathname}><Outlet /></PortalErrorBoundary>
              <WhatsNew preview={preview} />
              <StaffCompletionPrompt preview={preview} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="team-layout min-h-screen bg-background text-foreground md:flex">
      {/* Mobile top bar. Title sits in the middle so the bell does not crowd it. */}
      <header className="team-mobile-bar md:hidden sticky top-0 z-30 grid grid-cols-[auto_1fr_auto] items-center border-b border-border bg-card">
        <Button
          type="button" variant="ghost" size="icon"
          aria-expanded={mobileOpen} aria-controls="team-sidebar"
          onClick={() => setMobileOpen(true)}
          aria-label="Open team menu"
          className="h-11 w-11 inline-flex items-center justify-center rounded-md text-foreground hover:bg-accent"
        >
          <Menu size={18} />
        </Button>
        <span className="team-mobile-title truncate text-center text-xs font-semibold">Team portal</span>
        <div className="team-mobile-actions flex items-center">
          <NotificationBell />
          <NavLink
            to={navTo("/settings")}
            className="h-11 w-11 inline-flex items-center justify-center rounded-md"
            aria-label="My account"
          >
            <Avatar className="h-7 w-7">
              {profile?.avatar_url ? <AvatarImage src={profile.avatar_url} alt="" /> : null}
              <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
            </Avatar>
          </NavLink>
        </div>
      </header>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 z-40 bg-foreground/40 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
          aria-hidden
        />
      )}
      <aside
        id="team-sidebar" aria-label="Team navigation"
        className={cn(
          "team-sidebar border-r border-border bg-[#F4F6F7] dark:bg-[#231F20] flex flex-col min-h-0 overflow-y-auto transition-transform duration-200",
          // Mobile: off-canvas drawer
          "fixed inset-y-0 left-0 z-50 w-64 md:static md:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0",
          // Desktop width — respects the collapse toggle
          collapsed ? "md:w-14" : "md:w-60",
        )}
      >
        <div
          className={cn(
            "border-b border-border flex items-center",
            sidebarCollapsed ? "px-2 py-3 justify-center" : "px-5 py-5 justify-between",
          )}
        >
          {!sidebarCollapsed && (
            <NavLink
              to={navTo("/settings")}
              className="flex items-center gap-2 group"
              title="My Profile"
            >
              <div>
                <div className="text-sm font-semibold group-hover:text-primary transition-colors">Team portal</div>
                <div className="text-xs text-muted-foreground">{isAdmin ? "Admin" : "Workspace"}</div>
              </div>
            </NavLink>
          )}
          <div className="flex items-center gap-1">
            <Button
              onClick={() => setCollapsed((c) => !c)}
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 hidden md:inline-flex"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </Button>
            <Button
              onClick={() => setMobileOpen(false)}
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0 md:hidden"
              aria-label="Close team menu"
            >
              <X size={16} />
            </Button>
          </div>
        </div>
        <nav onClick={() => setMobileOpen(false)} className={cn("flex-1 min-h-0 space-y-1 overflow-y-auto", sidebarCollapsed ? "p-2" : "p-3")}>
          <NavLink to={navTo("/settings")} className={sidebarCollapsed ? collapsedNavClass : navClass} title={sidebarCollapsed ? accountLabel : undefined}>
            <Avatar className="h-5 w-5">
              {profile?.avatar_url ? <AvatarImage src={profile.avatar_url} alt="" /> : null}
              <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
            </Avatar>
            {!sidebarCollapsed && accountLabel}
          </NavLink>
          {visibleNav.map((n) => (
            <NavLink key={n.to} to={navTo(n.to)} end={n.end} className={sidebarCollapsed ? collapsedNavClass : navClass} title={sidebarCollapsed ? n.label : undefined}>
              <n.icon size={16} />
              {!sidebarCollapsed && n.label}
            </NavLink>
          ))}
          {isAdmin && (
            <>
              {!sidebarCollapsed && (
                <button type="button" className="mt-3 flex min-h-11 w-full items-center justify-between px-3 py-2 text-[10px] uppercase tracking-wider text-muted-foreground" onClick={(event) => { event.stopPropagation(); setAdminOpen((open) => !open); }} aria-expanded={adminOpen}>
                  Admin
                  <span>{adminOpen ? "Hide" : "Show"}</span>
                </button>
              )}
              {sidebarCollapsed && <div className="my-2 mx-auto w-6 border-t border-border" />}
              {(sidebarCollapsed || adminOpen) && adminNav.map((n) => (
                <NavLink key={n.to} to={navTo(n.to)} className={sidebarCollapsed ? collapsedNavClass : navClass} title={sidebarCollapsed ? n.label : undefined}>
                  <n.icon size={16} />
                  {!sidebarCollapsed && n.label}
                </NavLink>
              ))}
            </>
          )}
        </nav>
        <div className={cn("border-t border-border", sidebarCollapsed ? "space-y-2 p-2" : "space-y-2 p-2")}>
          {!sidebarCollapsed && (
            <a href="/" className="flex items-center gap-2 px-1 text-xs text-muted-foreground hover:text-foreground">
              <ExternalLink size={12} /> Back to website
            </a>
          )}
          <div className={cn(sidebarCollapsed ? "space-y-2" : "flex items-center gap-1")}>
            <ThemeToggle collapsed={sidebarCollapsed || true} />
            <AccentPicker collapsed />
            <Button
              onClick={handleSignOut}
              variant="outline"
              size="icon"
              className="h-9 w-9"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={14} />
            </Button>
          </div>
        </div>
      </aside>
      <main className="team-content flex-1 overflow-auto min-w-0">
        <div className="sticky top-0 z-20 hidden items-center justify-end border-b border-[#231F20]/10 bg-[#F4F6F7] px-4 py-1 dark:border-[#F4F6F7]/15 dark:bg-[#231F20] md:flex">
          <NotificationBell />
        </div>
        <div className="max-w-6xl mx-auto p-4 sm:p-6 md:p-8">
          <PortalErrorBoundary key={location.pathname}><Outlet /></PortalErrorBoundary>
          <WhatsNew preview={preview} />
          <StaffCompletionPrompt preview={preview} />
          <footer className="team-portal-foot">Rhozeland team portal. Questions go to the team inbox.</footer>
        </div>
      </main>
    </div>
  );
}
