// Redeem rules for public-account rewards. Public accounts have no redemption backend yet, so the perks below are
// samples: they read the real balance to decide what is in reach, and confirming never takes points.
export type Perk = { id: string; name: string; cost: number; description: string; sample: true };

export const SAMPLE_PERKS: Perk[] = [
  { id: "studio-hour", name: "Studio hour", cost: 5000, description: "One hour in the Rhozeland studio with an engineer.", sample: true },
  { id: "project-call", name: "Project call", cost: 1500, description: "A 20-minute planning call with the Rhozeland team.", sample: true },
  { id: "merch-discount", name: "Merch discount", cost: 1000, description: "A discount on one drop in the Rhozeland shop.", sample: true },
  { id: "mix-feedback", name: "Mix feedback", cost: 750, description: "Written notes on one track from a Rhozeland producer.", sample: true },
  { id: "event-entry", name: "Event entry", cost: 500, description: "Entry for one to a Rhozeland community night.", sample: true },
  { id: "profile-feature", name: "Profile feature", cost: 2500, description: "Your profile featured on Discover for a week.", sample: true },
];

/** A perk is in reach only with a known balance that covers its cost. */
export const canRedeem = (balance: number | null, perk: Perk) => balance !== null && Number.isFinite(balance) && balance >= perk.cost;

/** Plain-language reason shown on the disabled Redeem button. Empty when the perk is in reach. */
export function redeemBlocker(balance: number | null, perk: Perk, signedIn: boolean): string {
  if (!signedIn) return "Sign in to redeem.";
  if (balance === null) return "Checking your balance…";
  if (balance < perk.cost) return `You need ${(perk.cost - balance).toLocaleString("en-US")} more points.`;
  return "";
}
