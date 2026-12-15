// Rewards explainer in the v2 system: Aurora header with the member's balance, then Earn, Level up and Redeem.
// Rhoze points are loyalty rewards only. No prices, no investing, nothing that is not live without a Coming soon chip.
import { useEffect, useState } from "react";
import { ArrowUpRight, CheckCircle2, CreditCard, Handshake, Heart, Award, type LucideIcon } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { REWARD_AMOUNTS } from "./Rewards";
import { passLevel } from "./pass-logic";
import { EARN_ACTIONS, PASS_BADGES, REDEEM, passRanks } from "./rewards-guide";
import "./rewards.css";
import "./rewards-v2.css";

const db = supabase as any;
const n = (v: number) => v.toLocaleString("en-US");
const ICONS: Record<string, LucideIcon> = { release_published: CheckCircle2, role_application: Handshake, project_like: Heart, project_payment: CreditCard };

export default function RewardsIntro({ userId, onSignIn }: { userId?: string | null; onSignIn?: () => void }) {
  const [balance, setBalance] = useState<number | null>(null);
  const [xp, setXp] = useState<number | null>(null);
  const [amounts, setAmounts] = useState<Record<string, number>>({ release_published: REWARD_AMOUNTS.release_published, role_application: REWARD_AMOUNTS.role_application, project_like: REWARD_AMOUNTS.project_like });
  const [perCredit, setPerCredit] = useState<number | null>(null);
  useEffect(() => {
    let on = true;
    // Amounts come from the database rule at render time, so retuned values show without a code change.
    Promise.all(["release_published", "role_application", "project_like"].map((kind) => db.rpc("rz_reward_amount", { p_kind: kind }).then(({ data }: any) => [kind, Number(data)] as const))).then((rows) => {
      if (on && rows.every(([, v]) => Number.isFinite(v) && v > 0)) setAmounts(Object.fromEntries(rows));
    }).catch(() => { /* keep the built-in amounts */ });
    return () => { on = false; };
  }, []);
  useEffect(() => {
    if (!userId) { setBalance(null); setXp(null); setPerCredit(null); return; }
    let on = true;
    db.rpc("my_rewards").then(({ data }: any) => { const row = Array.isArray(data) ? data[0] : data; if (on) setBalance(Number(row?.balance ?? 0)); });
    db.rpc("creator_progress", { p_user_id: userId }).then(({ data }: any) => { if (on && data) setXp(Number(data.xp ?? 0)); });
    db.rpc("my_call_credits").then(({ data }: any) => { const v = Number(data?.[0]?.rhoze_per_credit); if (on && v > 0) setPerCredit(v); });
    return () => { on = false; };
  }, [userId]);
  const level = xp === null ? null : passLevel(xp);
  const ranks = passRanks();
  return <div className="rz-rw2">
    <header className="rz-rw2-head rz-spectral" data-palette="aurora">
      <p className="rz-mono">Rhoze Rewards · Loyalty points</p>
      <h1>Rewards for doing the work.</h1>
      <p className="rz-rw2-lead">Earn Rhoze points by taking part. Level up your Creator Pass. Redeem what is live today.</p>
      {userId ? <div className="rz-rw2-balance rz-glass" aria-live="polite">
        <span className="rz-mono">Your balance</span>
        <strong>{balance === null ? "…" : n(balance)}<small> points</small></strong>
        {level && <span className="rz-mono"><Award size={13} aria-hidden /> {level.title} · Level {level.level}</span>}
        <span className="rz-mono">1 point is 1 cent toward a RhozeOS pledge, up to half the pledge.</span>
      </div> : userId === null ? <button type="button" className="rz-pill" onClick={onSignIn}>Sign in to see your points</button> : <span className="rz-mono">Loading your account…</span>}
    </header>

    <section className="rz-rw2-sec" aria-labelledby="rw-earn">
      <p className="rz-mono">01 / Earn</p><h2 id="rw-earn">Earn</h2>
      <ul className="rz-rw2-grid">{EARN_ACTIONS.map((a) => { const Icon = ICONS[a.kind]; const amount = a.kind === "project_payment" ? `+${n(REWARD_AMOUNTS.project_payment_per_dollar)} per $1` : `+${n(amounts[a.kind])}`; return <li key={a.kind} className="rz-rw2-card"><Icon size={22} strokeWidth={1.75} aria-hidden /><b>{a.title}</b><p>{a.note}</p><span className="rz-rw2-amount">{amount}<small className="rz-mono"> points</small></span></li>; })}</ul>
      <p className="rz-rw2-note">Each action counts once per project or role, so repeating it adds nothing. The Rhozeland team can also add points for contributions.</p>
    </section>

    <section className="rz-rw2-sec" aria-labelledby="rw-level">
      <p className="rz-mono">02 / Level up</p><h2 id="rw-level">Level up</h2>
      <ol className="rz-rw2-ranks">{ranks.map((r) => <li key={r.title} className="rz-rw2-card" aria-current={level?.title === r.title ? "true" : undefined}><span className="rz-mono">{r.from === r.to ? `Level ${r.from}` : `Levels ${r.from} to ${r.to}`}</span><b>{r.title}</b><span className="rz-rw2-amount">{n(r.xp)}<small className="rz-mono"> XP</small></span>{level?.title === r.title && <span className="rz-rw2-chip is-live rz-mono">You are here</span>}</li>)}</ol>
      <ul className="rz-rw2-badges" aria-label="Creator Pass badges">{PASS_BADGES.map(([badge, how]) => <li key={badge}><b>{badge}</b><span className="rz-mono">{how}</span></li>)}</ul>
      <p className="rz-rw2-note">XP counts everything you have earned, even after points leave your balance. Your rank celebrates contributions; it is not a prize or a guaranteed discount.</p>
    </section>

    <section className="rz-rw2-sec" aria-labelledby="rw-redeem">
      <p className="rz-mono">03 / Redeem</p><h2 id="rw-redeem">Redeem</h2>
      <ul className="rz-rw2-grid">{REDEEM.map((r) => <li key={r.title} className="rz-rw2-card"><span className={`rz-rw2-chip rz-mono ${r.status === "live" ? "is-live" : ""}`}>{r.status === "live" ? "Live" : "Coming soon"}</span><b>{r.title}</b><p>{r.note}{r.title === "Project call credits" && perCredit ? ` ${n(perCredit)} points = 1 credit.` : ""}</p>{r.href && <a className="rz-rw2-link" href={r.href}>{r.cta} <ArrowUpRight size={14} aria-hidden /></a>}</li>)}</ul>
      <a className="rz-rw2-shop" href="/shop"><span><span className="rz-mono">Shop</span><b>Rhozeland Essentials and Drop 01</b></span><span className="rz-pill rz-pill--glass">Go to the shop <ArrowUpRight aria-hidden /></span></a>
    </section>
  </div>;
}

export function RewardsSmallPrint() {
  return <p className="rz-rw-small"><b>Not an investment.</b> Rhoze points and perks have no cash value and no price here. They can't be bought on this site, and perks may change. Backing projects happens separately on RhozeOS. <a href="/about.html#rhozeos">Backers (via RhozeOS)</a></p>;
}
