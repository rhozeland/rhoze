import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import SignInPage from "@/auth/SignInPage";
import "@/auth/sign-in.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SignInPage />
  </StrictMode>,
);
