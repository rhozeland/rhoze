// Plain-language explainer: $RHOZE is a loyalty/rewards coin only. No prices, no investing.
import { Handshake, CheckCircle2, UserPlus, Mic2, Shirt, CalendarCheck, Heart, CreditCard, Gift, Sparkles } from "lucide-react";
import { REWARD_AMOUNTS } from "./Rewards";
import "./rewards.css";

// Only the ways that award $RHOZE today. Amounts mirror the database rules (rz_reward_amount and the payment trigger).
const n = (v: number) => v.toLocaleString("en-US");
const EARN = [
  [CheckCircle2, "Publish a project", `+${n(REWARD_AMOUNTS.release_published)}`, "When your project goes public."],
  [Handshake, "Apply to collaborate", `+${n(REWARD_AMOUNTS.role_application)}`, "For each open role you apply to."],
  [Heart, "Like a project", `+${n(REWARD_AMOUNTS.project_like)}`, "The first time you like a project."],
  [CreditCard, "Pay toward your project", `+${n(REWARD_AMOUNTS.project_payment_per_dollar)} per $1`, "For every dollar paid toward your project."],
  [Gift, "Team bonuses", "", "The Rhozeland team can add rewards. No set amount."],
  [UserPlus, "Refer people", "", "Coming soon. Referral rewards aren't live yet."],
] as const;
const REDEEM = [
  [Mic2, "Studio time", "", "Sessions with the Rhozeland team."],
  [Shirt, "Merch discounts", "", "Money off drops in the Rhozeland shop."],
  [CalendarCheck, "Booking credits", "", "Credits when you book a project call."],
] as const;

type Row = readonly [typeof Gift, string, string, string];
const Grid = ({ id, title, Icon, rows }: { id: string; title: string; Icon: typeof Gift; rows: readonly Row[] }) => (
  <section className="rz-rw-block" aria-labelledby={id}>
    <h2 id={id} className="rz-rw-h"><Icon size={20} aria-hidden /> {title}</h2>
    <ul className="rz-rw-cards">
      {rows.map(([I, t, amount, d]) => (
        <li key={t} className="rz-rw-item">
          <span className="rz-tile"><I size={24} aria-hidden /></span>
          <b>{t}</b>
          <p>{d}</p>
          {amount && <span className="rz-stat"><strong>{amount}</strong><small>$RHOZE</small></span>}
        </li>
      ))}
    </ul>
  </section>
);

export default function RewardsIntro() {
  return (
    <div className="rz-rw-intro">
      <header>
        <h1>Rewards for doing the work.</h1>
        <p>$RHOZE is Rhozeland's loyalty coin. Earn it by taking part, spend it on perks and credits.</p>
      </header>
      <Grid id="rz-rw-earn" title="Earn" Icon={Sparkles} rows={EARN} />
      <Grid id="rz-rw-redeem" title="Redeem" Icon={Gift} rows={REDEEM} />
    </div>
  );
}

export function RewardsSmallPrint() {
  return <p className="rz-rw-small"><b>Not an investment.</b> $RHOZE rewards have no promised cash value and no price here. They can't be bought on this site, and perks may change. Backing projects happens separately on RhozeOS. <a href="/about.html#rhozeos">Backers (via RhozeOS)</a></p>;
}
