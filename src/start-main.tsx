import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import { HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import StartPage from "@/start/StartPage";
import StartIntake from "@/start/StartIntake";
import CheckoutReturn from "@/start/CheckoutReturn";
import { PageTracker } from "@/lib/analytics";
import "@/index.css";

const qc = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={qc}>
      <HashRouter>
        <PageTracker />
        <TooltipProvider>
          <Routes>
            <Route path="/" element={<StartIntake />} />
            <Route path="/dashboard" element={<StartPage />} />
            <Route path="/return" element={<CheckoutReturn />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster />
        </TooltipProvider>
      </HashRouter>
    </QueryClientProvider>
  </StrictMode>,
);