// In-page Square card form. The application id comes from the server, not a build-time variable.
// Live card fields are the Square iframe. This page never draws its own card inputs.
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { checkoutCanPay, checkoutCopy, type CheckoutPhase } from "./checkout-state";

declare global {
  interface Window {
    Square?: {
      payments: (appId: string, locationId: string) => Promise<{
        card: () => Promise<{ attach: (sel: string) => Promise<void>; tokenize: () => Promise<{ status: string; token?: string; errors?: { message: string }[] }> }>;
      }>;
    };
  }
}

function loadSquare() {
  if (window.Square) return Promise.resolve();
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector("script[data-square-sdk]");
    if (existing) { existing.addEventListener("load", () => resolve()); return; }
    const script = document.createElement("script");
    script.src = "https://web.squarecdn.com/v1/square.js";
    script.async = true;
    script.dataset.squareSdk = "1";
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Square could not load"));
    document.head.appendChild(script);
  });
}

export default function SquarePayForm({
  preview, hostedOnly, amountLabel, projectTitle, onToken, onHosted,
}: {
  preview?: boolean;
  hostedOnly?: boolean;
  amountLabel: string;
  projectTitle?: string;
  onToken: (token: string) => Promise<{ ok: boolean; uncertain?: boolean; error?: string }>;
  onHosted: () => void;
}) {
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");
  const [phase, setPhase] = useState<CheckoutPhase>(preview ? "preview" : "unavailable");
  const [inPage, setInPage] = useState(false);
  const cardRef = useRef<{ tokenize: () => Promise<{ status: string; token?: string; errors?: { message: string }[] }> } | null>(null);

  useEffect(() => {
    if (preview) { setPhase("preview"); setInPage(false); return; }
    if (hostedOnly) { setPhase("unavailable"); setInPage(false); return; }
    let gone = false;
    supabase.functions.invoke("square-pay-config", { body: {} }).then(async ({ data }) => {
      if (gone) return;
      const appId = String(data?.application_id || "");
      const locationId = String(data?.location_id || "DDWDTXBFW3T4R");
      if (!appId) { setInPage(false); setPhase("unavailable"); return; }
      setInPage(true);
      await loadSquare();
      if (gone || !window.Square) return;
      const payments = await window.Square.payments(appId, locationId);
      const card = await payments.card();
      // Square mounts its own PCI fields into this empty node.
      await card.attach("#rz-square-card");
      cardRef.current = card;
      setReady(true);
      setPhase("ready");
    }).catch(() => { if (!gone) { setInPage(false); setPhase("unavailable"); } });
    return () => { gone = true; };
  }, [preview, hostedOnly]);

  const pay = async () => {
    if (!checkoutCanPay(phase) || preview) return;
    if (!cardRef.current) return;
    setPhase("pending"); setErr("");
    const result = await cardRef.current.tokenize();
    if (result.status !== "OK" || !result.token) {
      setPhase("failed");
      setErr(result.errors?.[0]?.message || "Check the card details.");
      return;
    }
    try {
      const paid = await onToken(result.token);
      if (paid.uncertain) { setPhase("uncertain"); return; }
      if (!paid.ok) { setPhase("failed"); setErr(paid.error || checkoutCopy("failed", amountLabel)); return; }
      setPhase("paid");
    } catch {
      setPhase("uncertain");
    }
  };

  return (
    <div className="rz-checkout">
      <p className="rz-checkout-kicker">{projectTitle || "Project"} · Full payment</p>
      <p className="rz-checkout-amount">{amountLabel} due</p>
      <p className="rz-phase1-muted">{checkoutCopy(phase, amountLabel)}</p>
      {preview ? (
        <>
          {/* Preview shows the live layout, disabled. The empty host is where Square mounts later. */}
          <div id="rz-square-card" className="is-preview" aria-hidden="true" />
          <p className="rz-phase1-muted">Card payments are processed by Square</p>
          <button type="button" className="rz-phase1-pill accent" disabled>Pay {amountLabel}</button>
        </>
      ) : !inPage ? (
        <button type="button" className="rz-phase1-pill accent" onClick={onHosted}>Open Square invoice</button>
      ) : (
        <>
          {/* Empty host for the Square Web Payments card. No local card number fields. */}
          <div id="rz-square-card" />
          <p className="rz-phase1-muted">Card payments are processed by Square</p>
          {err && <p className="rz-phase1-muted" role="alert">{err}</p>}
          <button type="button" className="rz-phase1-pill accent" disabled={!ready || !checkoutCanPay(phase)} onClick={() => void pay()}>
            {phase === "pending" ? "Processing…" : phase === "uncertain" ? "Checking payment status" : `Pay ${amountLabel}`}
          </button>
        </>
      )}
    </div>
  );
}
