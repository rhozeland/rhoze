import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import StartPage from "@/start/StartPage";
import ReleasePage from "@/create/ReleasePage";
import PrivateWorkspace from "@/create/PrivateWorkspace";
import PortfolioPage from "@/create/PortfolioPage";
import { PROJECT_SLUG_ALIASES, PROJECTS_GONE, publicSlugRedirect } from "@/create/case-study";
import RewardsPage from "@/create/RewardsPage";
import { ShopProductPage } from "@/shop/Shop";
import { CreatorProfile, BrandProfile, MyProfile } from "@/create/ProfilePages";
import { SavedPage, MessagesPage } from "@/create/ProfileExtras";
import { PageTracker } from "@/lib/analytics";
import "@/index.css";
import WaitlistPage from "@/waitlist/WaitlistPage";
import StartIntake from "@/start/StartIntake";
import ShopPage from "@/shop/ShopPage";
import PodcastApp from "@/podcast/PodcastPages";
import { GetFeaturedPage, MySubmissionsPage } from "@/create/GetFeatured";
import ClientDashboard from "@/create/ClientDashboard";
import { FluxHome } from "@/design/FluxHome";
import { teamPortalUrl } from "@/team/lib/portalRouting";

const teamJump = teamPortalUrl(location.pathname, location.search, location.hash);
const bannedSlug = publicSlugRedirect(location.pathname);

const releaseMatch = location.pathname.match(/^\/release\/([^/]+)\/?$/);

const exclusiveMatch = location.pathname.match(/^\/release\/([^/]+)\/exclusive\/?$/);

const discoverMatch = location.pathname.match(/^\/(discover|projects)\/?$/);
const workspaceMatch = location.pathname.match(/^\/workspace\/([^/]+)(?:\/pay\/[^/]+)?\/?$/);
const portfolioMatch = location.pathname.match(/^\/project\/([^/]+)\/?$/);

const profileMatch = location.pathname.match(/^\/(creator|brand)\/([^/]+)\/?$/);

const acctMatch = location.pathname.match(/^\/(saved|messages)\/?$/);
const productMatch = location.pathname.match(/^\/product\/([^/]+)\/?$/);
if (teamJump) {
  // The head script usually gets there first. This catches a homepage bundle that already started.
  location.replace(teamJump);
} else if (bannedSlug) {
  location.replace(bannedSlug + location.search + location.hash);
} else if (/^\/(get-featured|submissions)\/?$/.test(location.pathname)) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "profile-root";
  document.body.appendChild(el);
  createRoot(el).render(location.pathname.startsWith("/get-featured") ? <GetFeaturedPage /> : <MySubmissionsPage />);
} else if (/^\/podcast\/?$/.test(location.pathname)) {
  location.replace("/about#podcast");
} else if (/^\/podcast\//.test(location.pathname)) {
  // Episode pages stay here. The series index lives on the About page.
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "profile-root";
  document.body.appendChild(el);
  createRoot(el).render(<PodcastApp />);
} else if (/^\/start(\/|$)/.test(location.pathname) || /^\/shop\/?$/.test(location.pathname)) {
  // Clean addresses for the Start and Shop entries (start.html / shop.html serve the same pages).
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "profile-root";
  document.body.appendChild(el);
  createRoot(el).render(location.pathname.startsWith("/start") ? <StartIntake /> : <ShopPage />);
} else if (/^\/waitlist\/?$/.test(location.pathname)) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "profile-root";
  document.body.appendChild(el);
  createRoot(el).render(<WaitlistPage />);
} else if (productMatch) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "profile-root";
  document.body.appendChild(el);
  document.title = "Shop | Rhozeland";
  createRoot(el).render(<ShopProductPage handle={decodeURIComponent(productMatch[1])} />);
} else if (/^\/rewards\/?$/.test(location.pathname)) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "profile-root";
  document.body.appendChild(el);
  createRoot(el).render(<RewardsPage />);
} else if (portfolioMatch) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "release-root";
  document.body.appendChild(el);
  const portfolioSlug = decodeURIComponent(portfolioMatch[1]);
  if (PROJECTS_GONE.has(portfolioSlug)) location.replace("/discover.html");
  else if (PROJECT_SLUG_ALIASES[portfolioSlug]) location.replace(`/project/${PROJECT_SLUG_ALIASES[portfolioSlug]}${location.search}${location.hash}`);
  else createRoot(el).render(<PortfolioPage slug={portfolioSlug} />);
} else if (/^\/workspace\/?$/.test(location.pathname)) {
  // Bare /workspace is the client home, not the public homepage.
  location.replace("/dashboard" + location.search);
} else if (/^\/book\/?$/.test(location.pathname)) {
  // /book stays the discovery-call start flow. Content sessions live at /session.
  location.replace("/start" + location.search + location.hash);
} else if (/^\/(session|content-day)\/?$/.test(location.pathname)) {
  location.replace("/session.html" + location.search + location.hash);
} else if (workspaceMatch) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "release-root";
  document.body.appendChild(el);
  createRoot(el).render(<PrivateWorkspace id={workspaceMatch[1]} />);
} else if (acctMatch) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "profile-root";
  document.body.appendChild(el);
  createRoot(el).render(acctMatch[1] === "saved" ? <SavedPage /> : <MessagesPage />);
} else if (/^\/dashboard\/?$/.test(location.pathname)) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "release-root";
  document.body.appendChild(el);
  // Demo records stay on the local server. A production client always sees their own account.
  const demo = import.meta.env.DEV && new URLSearchParams(location.search).get("demo") === "1";
  createRoot(el).render(<ClientDashboard demo={demo} />);
} else if (/^\/me\/?$/.test(location.pathname)) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "profile-root";
  document.body.appendChild(el);
  createRoot(el).render(<MyProfile />);
} else if (profileMatch) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "profile-root";
  document.body.appendChild(el);
  const pslug = decodeURIComponent(profileMatch[2]);
  createRoot(el).render(profileMatch[1] === "creator" ? <CreatorProfile slug={pslug} /> : <BrandProfile slug={pslug} />);
} else if (discoverMatch) {
  // Discover is the static Featured Projects page (public/discover.html).
  location.replace("/discover.html" + location.search);
} else if (exclusiveMatch) {
  const params = new URLSearchParams(location.search);
  params.set("tab", "exclusive");
  location.replace(`/release/${exclusiveMatch[1]}?${params}#exclusive`);
} else if (releaseMatch) {
  document.documentElement.classList.add("release-mode");
  const el = document.createElement("div");
  el.id = "release-root";
  document.body.appendChild(el);
  createRoot(el).render(<ReleasePage slug={decodeURIComponent(releaseMatch[1])} />);
} else {
  const rootElement = document.getElementById("homepage-workspace-root");
  if (rootElement) {
    const queryClient = new QueryClient();
    createRoot(rootElement).render(
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <FluxHome />
          <PageTracker />
          <StartPage embedded />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>,
    );
  }
}
