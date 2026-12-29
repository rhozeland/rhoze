// In-page Square card form. The application id comes from the server, not a build-time variable.
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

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
  preview, hostedOnly, onToken, onHosted,
}: {
  preview?: boolean;
  hostedOnly?: boolean;
  onToken: (token: string) => Promise<void>;
  onHosted: () => void;
}) {
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [inPage, setInPage] = useState(Boolean(preview));
  const cardRef = useRef<{ tokenize: () => Promise<{ status: string; token?: string; errors?: { message: string }[] }> } | null>(null);

  useEffect(() => {
    if (hostedOnly) { setInPage(false); return; }
    if (preview) { setInPage(true); setReady(true); return; }
    let gone = false;
    supabase.functions.invoke("square-pay-config", { body: {} }).then(async ({ data }) => {
      if (gone) return;
      const appId = String(data?.application_id || "");
      const locationId = String(data?.location_id || "DDWDTXBFW3T4R");
      if (!appId) { setInPage(false); return; }
      setInPage(true);
      await loadSquare();
      if (gone || !window.Square) return;
      const payments = await window.Square.payments(appId, locationId);
      const card = await payments.card();
      await card.attach("#rz-square-card");
      cardRef.current = card;
      setReady(true);
    }).catch(() => { if (!gone) setInPage(false); });
    return () => { gone = true; };
  }, [preview, hostedOnly]);

  const pay = async () => {
    if (preview) { await onToken("preview-token"); return; }
    if (!cardRef.current) return;
    setBusy(true); setErr("");
    const result = await cardRef.current.tokenize();
    if (result.status !== "OK" || !result.token) {
      setBusy(false);
      setErr(result.errors?.[0]?.message || "Check the card details.");
      return;
    }
    try { await onToken(result.token); } catch { setErr("The payment did not go through. You can try again."); }
    setBusy(false);
  };

  if (!inPage) {
    return (
      <div className="rz-phase1-card">
        <h2>Pay with Square</h2>
        <p className="rz-phase1-muted">Open the Square invoice to pay the approved CAD amount.</p>
        <button type="button" className="rz-phase1-pill accent" onClick={onHosted}>Open Square invoice</button>
      </div>
    );
  }

  return (
    <div className="rz-phase1-card">
      <h2>Pay in this workspace</h2>
      <p className="rz-phase1-muted">Card details stay with Square. Rhozeland charges the approved CAD amount.</p>
      {preview ? (
        <div className="rz-card-preview" aria-hidden="true">
          <span>Card number</span>
          <span>Expiry</span>
          <span>CVC</span>
        </div>
      ) : <div id="rz-square-card" />}
      {err && <p className="rz-phase1-muted" role="alert">{err}</p>}
      <button type="button" className="rz-phase1-pill accent" disabled={!ready || busy} onClick={() => void pay()}>{busy ? "Paying" : "Pay now"}</button>
    </div>
  );
}
