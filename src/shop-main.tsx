import { createRoot } from "react-dom/client";
import { TooltipProvider } from "@/components/ui/tooltip";
import ShopPage from "@/shop/ShopPage";
import { PageTracker } from "@/lib/analytics";
import "@/index.css";

createRoot(document.getElementById("root")!).render(<TooltipProvider><PageTracker /><ShopPage /></TooltipProvider>);
