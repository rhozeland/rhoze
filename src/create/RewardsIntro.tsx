// Plain-language explainer: $RHOZE is a loyalty/rewards coin only. No prices, no investing.
import { Handshake, CheckCircle2, UserPlus, Mic2, Shirt, CalendarCheck, Heart, CreditCard, Gift } from "lucide-react";
import { REWARD_AMOUNTS } from "./Rewards";
import "./rewards.css";

// Only the ways that award $RHOZE today. Amounts mirror the database rules (rz_reward_amount and the payment trigger).
const n = (v: number) => v.toLocaleString("en-US");
const EARN = [
  [CheckCircle2, "Publish a project", `+${n(REWARD_AMOUNTS.release_published)} $RHOZE when your project goes public.`],
  [Handshake, "Apply to collaborate", `+${n(REWARD_AMOUNTS.role_application)} $RHOZE for each open role you apply to.`],
  [Heart, "Like a project", `+${n(REWARD_AMOUNTS.project_like)} $RHOZE the first time you like a project.`],
  [CreditCard, "Pay toward your project", `+${n(REWARD_AMOUNTS.project_payment_per_dollar)} $RHOZE for every $1 paid toward your project.`],
  [Gift, "Team bonuses", "The Rhozeland team can add rewards to a project. No set amount."],
  [UserPlus, "Refer people — coming soon", "Referral rewards aren't live yet."],
] as const;
const REDEEM = [
  [Mic2, "Studio time", "Put rewards toward sessions with the Rhozeland team."],
  [Shirt, "Merch discounts", "Money off drops in the Rhozeland shop."],
  [CalendarCheck, "Booking credits", "Use rewards as credits when you book a project call."],
] as const;

export default function RewardsIntro({ compact = false }: { compact?: boolean }) {
  return (
    <section className={`rz-rw-intro${compact ? " is-compact" : ""}`} aria-labelledby="rz-rw-intro-h">
      <header>
        <span className="rz-rw-eyebrow">$RHOZE · Loyalty rewards</span>
        <h2 id="rz-rw-intro-h">Rewards for doing the work.</h2>
        <p>$RHOZE is Rhozeland's loyalty coin. You earn it by taking part, and you spend it on perks and credits. That's all it is.</p>
      </header>
      <div className="rz-rw-grid">
        <div className="rz-rw-col">
          <h3>How you earn</h3>
          <ul>{EARN.map(([Icon, t, d]) => <li key={t}><span className="rz-rw-ico"><Icon size={16} /></span><div><b>{t}</b><p>{d}</p></div></li>)}</ul>
        </div>
        <div className="rz-rw-col">
          <h3>What you can redeem</h3>
          <ul>{REDEEM.map(([Icon, t, d]) => <li key={t}><span className="rz-rw-ico"><Icon size={16} /></span><div><b>{t}</b><p>{d}</p></div></li>)}</ul>
        </div>
      </div>
      <p className="rz-rw-small"><b>Not an investment.</b> $RHOZE rewards have no promised cash value and no price here. They can't be bought on this site, and perks may change. Backing projects happens separately on RhozeOS. <a href="/about.html#rhozeos">Backers (via RhozeOS)</a></p>
    </section>
  );
}
