import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import BookPage from "@/book/BookPage";
import { PageTracker } from "@/lib/analytics";
import "@/index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PageTracker />
    <BookPage />
  </StrictMode>,
);
