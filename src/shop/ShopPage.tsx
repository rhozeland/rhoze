// /shop: the Rhozeland Essentials pieces as a v2 grid that links out to rhozeland.shop. No prices here; the store
// stays the source for stock, price and checkout. "Notify me" reuses the existing early-access list.
import { useEffect, useState } from "react";
import { ArrowUpRight, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "@/create/shared";
import teeLogo from "@/assets/merch/tee-logo.jpg.asset.json";
import hoodie from "@/assets/merch/hoodie-sunfade.jpg.asset.json";
import vest from "@/assets/merch/vest.jpg.asset.json";
import teeEarth from "@/assets/merch/tee-earth.jpg.asset.json";
import jacket from "@/assets/merch/jacket.jpg.asset.json";
import lookbook from "@/assets/merch/essential-wear.jpg.asset.json";
import { NOTIFY_LINE, notifyEmail } from "./shop-notify";
import "./shop-page.css";

export const STORE_URL = "https://rhozeland.shop";
/** The Rhozeland Essentials pieces sold on rhozeland.shop. Width and height are the photo files' own sizes. */
export const PIECES = [
  { name: "Rhozeland Base Logo tee", image: teeLogo.url, w: 2048, h: 2731 },
  { name: "Gradient Hoodie", image: hoodie.url, w: 2048, h: 2731 },
  { name: "Toybox Vest", image: vest.url, w: 2048, h: 2731 },
  { name: "Heavyweight (Toybox)", image: teeEarth.url, w: 2048, h: 2731 },
  { name: "Varsity jacket", image: jacket.url, w: 2048, h: 2731 },
  { name: "Contrast Side Stripe Track Jacket", image: lookbook.url, w: 1376, h: 768 },
] as const;
function Notify() {
  const [email, setEmail] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    const parsed = notifyEmail.safeParse(email);
    if (!parsed.success) return setError(parsed.error.issues[0].message);
    setBusy(true);
    try {
      const { data, error: failure } = await supabase.rpc("waitlist_join", { p_email: parsed.data, p_role: "fan", p_project_line: NOTIFY_LINE, p_referrer: "" });
      const status = (data as { status?: string } | null)?.status;
      if (failure || (status !== "joined" && status !== "duplicate")) setError("We couldn't add you right now. Please try again.");
      else setDone(true);
    } catch { setError("Check your connection and try again."); } finally { setBusy(false); }
  };
  if (done) return <p className="rz-shop2-done" role="status"><Check size={18} aria-hidden /> You're on the list. We'll email you when Drop 01 lands.</p>;
  return <form className="rz-shop2-notify" onSubmit={submit} noValidate>
    <label htmlFor="shop-notify">Email me when Drop 01 lands</label>
    <div><input id="shop-notify" type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={error ? true : undefined} aria-describedby={error ? "shop-notify-err" : undefined} /><button type="submit" className="rz-pill" disabled={busy}>{busy ? "Adding…" : "Notify me"}</button></div>
    {error && <p id="shop-notify-err" className="rz-shop2-err" role="alert">{error}</p>}
  </form>;
}

export default function ShopPage() {
  useEffect(() => { document.title = "Shop | Rhozeland"; }, []);
  return <Shell className="rz-shop2-shell"><div className="rz-shop2">
    <section className="rz-shop2-drop rz-spectral" data-palette="gilt" aria-labelledby="shop-drop">
      <p className="rz-mono">Drop 01 · Coming soon</p>
      <h1 id="shop-drop">Drop 01</h1>
      <p className="rz-shop2-lead">The next Rhozeland release is on its way.</p>
      <Notify />
    </section>
    <section aria-labelledby="shop-essentials" className="rz-shop2-sec">
      <header><div><p className="rz-mono">Available now · rhozeland.shop</p><h2 id="shop-essentials">Rhozeland Essentials</h2></div><a className="rz-pill rz-pill--glass" href={STORE_URL} target="_blank" rel="noopener noreferrer">Visit the store <ArrowUpRight aria-hidden /></a></header>
      <ul className="rz-shop2-grid">{PIECES.map((p, i) => <li key={p.name}><a href={STORE_URL} target="_blank" rel="noopener noreferrer" aria-label={`${p.name}: shop on rhozeland.shop`}>
        <span className="rz-shop2-img"><img src={p.image} alt={p.name} width={p.w} height={p.h} loading={i < 3 ? "eager" : "lazy"} decoding="async" sizes="(max-width:700px) 80vw, (max-width:1100px) 46vw, 380px" /></span>
        <span className="rz-mono">{String(i + 1).padStart(2, "0")} / {String(PIECES.length).padStart(2, "0")} · Essentials</span>
        <b>{p.name}</b>
        <span className="rz-pill rz-pill--glass">Shop on rhozeland.shop <ArrowUpRight aria-hidden /></span>
      </a></li>)}</ul>
    </section>
  </div></Shell>;
}
