// What the Rewards page may claim. Every row maps to something the app really does today; anything else is marked
// "soon" and shown with a Coming soon chip. No cash value, price or return is ever stated.
import { XP_LEVELS, passLevel } from "./pass-logic";

/** The only actions that add points, by the kind the database records for each. */
export const EARN_ACTIONS = [
  { kind: "release_published", title: "Publish a project", note: "When your project goes public." },
  { kind: "role_application", title: "Apply to collaborate", note: "For each open role you apply to." },
  { kind: "project_like", title: "Like a project", note: "The first time you like a project." },
  { kind: "project_payment", title: "Pay toward your project", note: "For every dollar paid toward your own project." },
] as const;

/** Creator Pass ranks, read from the same level rules the pass itself uses. */
export function passRanks() {
  const ranks: { title: string; from: number; to: number; xp: number }[] = [];
  XP_LEVELS.forEach((xp, i) => {
    const { title, level } = passLevel(xp);
    const last = ranks[ranks.length - 1];
    if (last && last.title === title) last.to = level; else ranks.push({ title, from: level, to: level, xp });
    void i;
  });
  return ranks;
}

export const PASS_BADGES = [
  ["Project maker", "Publish a project"],
  ["Supporter", "Like a project"],
  ["Collaborator", "Apply to a role"],
  ["Project backer", "Pay toward a project"],
] as const;

export type RedeemRow = { title: string; note: string; status: "live" | "soon"; href?: string; cta?: string };
export const REDEEM: RedeemRow[] = [
  { title: "Project call credits", note: "Points turn into credits that cover a 20-minute project call with the team, booked from your project.", status: "live", href: "/create.html", cta: "Open your projects" },
  { title: "Send to your wallet", note: "Ask to move your points to a linked wallet. Each request is reviewed by the team before it is sent.", status: "live", href: "/rewards?tab=balance", cta: "Open your balance" },
  { title: "Merch discounts", note: "Points toward pieces in the shop. Checkout is card payment for now.", status: "soon" },
  { title: "Referral rewards", note: "Points for bringing collaborators in.", status: "soon" },
];
