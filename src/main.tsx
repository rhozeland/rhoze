import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import { HashRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import TeamApp from "@/team/TeamApp";
import { AuthProvider } from "@/team/lib/auth";
import { PageTracker } from "@/lib/analytics";
import PortalShell from "@/team/components/PortalShell";
import { PortalErrorBoundary, PortalFallback } from "@/team/components/PortalFallback";
import "@/index.css";

const queryClient = new QueryClient();

const root = document.getElementById("root");
if (root) {
  const portal = createRoot(root);
  try {
    portal.render(
      <StrictMode>
        <PortalErrorBoundary>
          <QueryClientProvider client={queryClient}>
            <HashRouter>
              <PageTracker />
              <AuthProvider>
                <TooltipProvider>
                  <PortalShell><TeamApp /></PortalShell>
                  <Toaster />
                  <Sonner />
                </TooltipProvider>
              </AuthProvider>
            </HashRouter>
          </QueryClientProvider>
        </PortalErrorBoundary>
      </StrictMode>,
    );
  } catch (error) {
    console.error("team portal", error);
    portal.render(<PortalFallback title="The team portal hit a problem" detail="This screen could not be drawn. Reload the page, or go back to the website." />);
  }
}

