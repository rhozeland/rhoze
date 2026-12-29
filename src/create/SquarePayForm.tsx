// In-page Square card form. The token goes to the server. The amount never does.
import { useEffect, useRef, useState } from "react";

const LOCATION = "DDWDTXBFW3T4R";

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

export default function SquarePayForm({ preview, onToken }: { preview?: boolean; onToken: (token: string) => Promise<void> }) {
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const cardRef = useRef<{ tokenize: () => Promise<{ status: string; token?: string; errors?: { message: string }[] }> } | null>(null);
  const appId = String(import.meta.env.VITE_SQUARE_APP_ID || "");

  useEffect(() => {
    if (preview) { setReady(true); return; }
    if (!appId) { setErr("Card pay needs the Square application id. You can still open the invoice."); return; }
    let gone = false;
    loadSquare().then(async () => {
      if (gone || !window.Square) return;
      const payments = await window.Square.payments(appId, LOCATION);
      const card = await payments.card();
      await card.attach("#rz-square-card");
      cardRef.current = card;
      setReady(true);
    }).catch(() => setErr("The card form could not load. Open the Square invoice instead."));
    return () => { gone = true; };
  }, [preview, appId]);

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
    try { await onToken(result.token); } catch { setErr("The payment did not go through."); }
    setBusy(false);
  };

  return (
    <div className="rz-phase1-card">
      <h2>Pay in this workspace</h2>
      <p className="rz-phase1-muted">Card details stay with Square. Rhozeland charges the approved CAD amount.</p>
      {preview ? <div id="rz-square-card" className="rz-phase1-muted">Card, Apple Pay, and Google Pay appear here on a live project.</div> : <div id="rz-square-card" />}
      {err && <p className="rz-phase1-muted" role="alert">{err}</p>}
      <button type="button" className="rz-phase1-pill accent" disabled={!ready || busy} onClick={() => void pay()}>{busy ? "Paying" : "Pay now"}</button>
    </div>
  );
}
