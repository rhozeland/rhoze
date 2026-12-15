import { createRoot } from "react-dom/client";
import { TooltipProvider } from "@/components/ui/tooltip";
import PodcastApp from "@/podcast/PodcastPages";
import { PageTracker } from "@/lib/analytics";
import "@/index.css";

// Standalone entry so /podcast does not load the homepage.
createRoot(document.getElementById("root")!).render(<TooltipProvider><PageTracker /><PodcastApp /></TooltipProvider>);
