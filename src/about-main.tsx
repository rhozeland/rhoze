import { createRoot } from "react-dom/client";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PageTracker } from "@/lib/analytics";
import AboutPage from "@/about/AboutPage";
import "@/index.css";

// Standalone entry so /about does not load the homepage.
createRoot(document.getElementById("root")!).render(
  <TooltipProvider>
    <PageTracker />
    <AboutPage />
  </TooltipProvider>,
);
