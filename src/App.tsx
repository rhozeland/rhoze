import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import { useEffect } from "react";

function useSystemTheme() {
  useEffect(() => {
    // Light by default; dark only when the visitor chose it.
    function applyTheme() {
      document.documentElement.classList.toggle("dark", localStorage.getItem("theme-override") === "dark");
    }
    applyTheme();

    // Listen for manual toggle events
    const handler = () => applyTheme();
    window.addEventListener("theme-changed", handler);
    return () => {
      window.removeEventListener("theme-changed", handler);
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