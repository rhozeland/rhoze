import { createRoot } from "react-dom/client";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PageTracker } from "@/lib/analytics";
import PlayPage from "@/play/PlayPage";
import "@/index.css";

// Dedicated Play entry so /play never downloads the homepage shell.
createRoot(document.getElementById("root")!).render(
  <TooltipProvider>
    <PageTracker />
    <PlayPage />
  </TooltipProvider>,
);
