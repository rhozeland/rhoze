// Plain-language explainer: $RHOZE is a loyalty/rewards coin only. No prices, no investing.
import { Handshake, CheckCircle2, UserPlus, Mic2, Shirt, CalendarCheck } from "lucide-react";
import "./rewards.css";

const EARN = [
  [Handshake, "Collaborate", "Join a project, apply for a role or bring your skills to someone's work."],
  [CheckCircle2, "Complete projects", "Publish a release and hit the milestones you planned."],
  [UserPlus, "Refer people", "Invite artists, brands and collaborators who go on to take part."],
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
