import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import { useEffect } from "react";

function useSystemTheme() {
  useEffect(() => {
    // Saved choice wins. Otherwise the team portal follows the OS.
    function applyTheme() {
      const path = window.location.pathname;
      const team = path.startsWith("/team");
      // Public pages stay light unless the review URL asks for dark. OS dark used to leak in after SiteNav and paint light type on the pale mesh.
      if (!team) {
        const reviewDark = /(?:^|[?&])theme=dark(?:&|$)/.test(window.location.search);
        document.documentElement.classList.toggle("dark", reviewDark);
        return;
      }
      const saved = localStorage.getItem("theme-override");
      const dark = saved === "dark" || (saved !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.classList.toggle("dark", dark);
    }
    applyTheme();

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => applyTheme();
    window.addEventListener("theme-changed", handler);
    media.addEventListener("change", handler);
    return () => {
      window.removeEventListener("theme-changed", handler);
      media.removeEventListener("change", handler);
    };
  }, []);
}

const queryClient = new QueryClient();

const App = () => {
  useSystemTheme();
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Index />
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;