import { Routes, Route, Navigate } from "react-router-dom";
import TeamLayout from "./components/TeamLayout";
import Dashboard from "./pages/Dashboard";
import TodayHome from "./pages/TodayHome";
import CRM from "./pages/CRM";
import Docs from "./pages/Docs";
import Directory from "./pages/Directory";
import Settings from "./pages/Settings";
import TeamAdmin from "./pages/TeamAdmin";
import WaitlistAdmin from "./pages/WaitlistAdmin";
import Payouts from "./pages/Payouts";
import Rewards from "./pages/Rewards";
import Leaderboard from "./pages/Leaderboard";
import LiveEditor from "./pages/LiveEditor";
import InvestAdmin from "./pages/InvestAdmin";
import Projects from "./pages/Projects";
import ContentDays from "./pages/ContentDays";
import ProjectDetail from "./pages/ProjectDetail";
import AdminProject from "./admin-project/AdminProject";
import Catalog from "./pages/Catalog";
import SiteContent from "./pages/SiteContent";
import Requests from "./pages/Requests";
import TimeAndPay from "./pages/TimeAndPay";
import Finance from "./pages/Finance";
import ClientPortal from "./pages/ClientPortal";
import Portal from "./pages/Portal";
import ResetPassword from "./pages/ResetPassword";
import ClientLayout from "./components/ClientLayout";
import ClientHome from "./pages/ClientHome";
import ClientProfile from "./pages/ClientProfile";
import ClientRequests from "./pages/ClientRequests";
import { useAuth } from "./lib/auth";
import { canAccessSection, DEPT_LABELS, loadSectionAccess } from "./lib/access";
import { PortalFallback } from "./components/PortalFallback";

function RequireSection({ path, children }: { path: string; children: React.ReactNode }) {
  const { isAdmin, department } = useAuth();
  if (canAccessSection(path, { isAdmin, department }, loadSectionAccess())) return <>{children}</>;
  const allowed = loadSectionAccess()[path];
  return (
    <div className="p-8 max-w-md mx-auto text-center space-y-3">
      <h1 className="text-2xl font-semibold">Section not available</h1>
      <p className="text-sm text-muted-foreground">
        {allowed?.length
          ? `This area is limited to ${allowed.map((d) => DEPT_LABELS[d]).join(", ")}. Ask an admin to change your department if you need access.`
          : "This area is limited to admins."}
      </p>
    </div>
  );
}

function RequireTeam({ children }: { children: React.ReactNode }) {
  const { loading, session, isTeam } = useAuth();
  // Local preview of the sample board. Production builds never take this path.
  const preview = import.meta.env.DEV && typeof window !== "undefined" && window.location.hash.includes("preview=1");
  if (preview) return <>{children}</>;
  // A token refresh keeps the session, so the open page stays mounted.
  if (loading && !session) return <PortalFallback quiet title="Opening the team portal" detail="Checking your sign-in. This usually takes a moment." />;
  if (!session) return <Navigate to="/login?as=team" replace />;
  if (!isTeam)
    return (
      <div className="p-8 max-w-md mx-auto text-center space-y-3">
        <h1 className="text-2xl font-semibold">No team access</h1>
        <p className="text-sm text-muted-foreground">
          Your account is signed in but has no team role. Ask an admin to assign you the
          <code className="mx-1 rounded bg-muted px-1">employee</code> or
          <code className="mx-1 rounded bg-muted px-1">admin</code> role.
        </p>
      </div>
    );
  return <>{children}</>;
}

function RequireClient({ children }: { children: React.ReactNode }) {
  const { loading, session } = useAuth();
  if (loading) return <PortalFallback quiet title="Opening the team portal" detail="Checking your sign-in. This usually takes a moment." />;
  if (!session) return <Navigate to="/client" replace />;
  return <>{children}</>;
}

export default function TeamApp() {
  return (
    <Routes>
      {/* Unified portal — single smart router for client + team auth. */}
      <Route path="/login" element={<Portal key="login" />} />
      <Route path="/portal" element={<Portal key="portal" />} />
      <Route path="/client" element={<Portal key="client" />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      {/* Client-facing portal — wrapped in ClientLayout so signed-in clients
          stay inside the client surface and never land in team pages. */}
      <Route
        element={
          <RequireClient>
            <ClientLayout />
          </RequireClient>
        }
      >
        {/* One client portal: the main-site dashboard and workspace. */}
        <Route path="/client/home" element={<ClientHome />} />
        <Route path="/client/requests" element={<ClientRequests />} />
        <Route path="/client/profile" element={<ClientProfile />} />
        <Route path="/portal/:id" element={<ClientPortal />} />
      </Route>
      <Route
        path="/"
        element={
          <RequireTeam>
            <TeamLayout />
          </RequireTeam>
        }
      >
        <Route index element={<TodayHome />} />
        <Route path="huddle" element={<Dashboard />} />
        {/* Priorities merged into Dashboard; legacy URL redirects */}
        <Route path="priorities" element={<Navigate to="/" replace />} />
        <Route path="crm" element={<RequireSection path="/crm"><CRM /></RequireSection>} />
        <Route path="projects" element={<Projects />} />
        <Route path="content-days" element={<ContentDays />} />
        {/* Client workspace admin sits beside the older ledger route. */}
        <Route path="projects/client/:id" element={<AdminProject />} />
        <Route path="projects/:id" element={<ProjectDetail />} />
        <Route path="catalog" element={<Catalog />} />
        <Route path="intake" element={<Navigate to="/projects?tab=inbox" replace />} />
        <Route path="client-projects" element={<Navigate to="/projects?tab=pipeline" replace />} />
        <Route path="requests" element={<Requests />} />
        <Route path="time" element={<RequireSection path="/time"><TimeAndPay /></RequireSection>} />
        {/* Finance is allowlist-gated in the page and in RLS, not by the generic admin role. */}
        <Route path="finance" element={<Finance />} />
        {/* Legacy URLs */}
        <Route path="timesheets" element={<Navigate to="/time" replace />} />
        <Route path="payroll" element={<Navigate to="/time" replace />} />
        <Route path="docs" element={<Docs />} />
        <Route path="directory" element={<Directory />} />
        <Route path="settings" element={<Settings />} />
        <Route path="team-admin" element={<RequireSection path="/team-admin"><TeamAdmin /></RequireSection>} />
        <Route path="waitlist" element={<WaitlistAdmin />} />
        <Route path="featured" element={<Navigate to="/site-content?tab=featured" replace />} />
        <Route path="site-content" element={<RequireSection path="/site-content"><SiteContent /></RequireSection>} />
        <Route path="payouts" element={<Payouts />} />
        <Route path="roles" element={<Navigate to="/team-admin" replace />} />
        <Route path="invites" element={<Navigate to="/team-admin" replace />} />
        <Route path="referral-codes" element={<Navigate to="/team-admin" replace />} />
        <Route path="rewards" element={<Rewards />} />
        <Route path="leaderboard" element={<RequireSection path="/leaderboard"><Leaderboard /></RequireSection>} />
        <Route path="live-editor" element={<RequireSection path="/live-editor"><LiveEditor /></RequireSection>} />
        <Route path="newsroom" element={<Navigate to="/site-content?tab=newsroom" replace />} />
        <Route path="invest" element={<InvestAdmin />} />
      </Route>
      <Route path="*" element={<PortalFallback title="That page is not in the portal" detail="The link does not match a team screen. Open the dashboard or go back to the website." />} />
    </Routes>
  );
}
