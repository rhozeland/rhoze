// Client portal words and demo records. Points are a thank-you balance, not a coin.

export const PIPELINE = [
  ["pending_approval", "Pending approval"],
  ["submitted", "Submitted"],
  ["in_review", "In review"],
  ["proposal_sent", "Proposal sent"],
  ["accepted", "Accepted"],
  ["deposit_paid", "Paid"],
  ["in_production", "In production"],
  ["delivered", "Delivered"],
  ["complete", "Complete"],
] as const;

export type PortalStatus = (typeof PIPELINE)[number][0];

const canonical = (status: string) => {
  if (status === "completed") return "complete";
  // Team approval stores "active". On the client path that is the open working room.
  if (status === "active") return "in_production";
  // Older rows stored brief while the brief waited for approval.
  if (status === "brief") return "pending_approval";
  if (status === "paid") return "deposit_paid";
  return status;
};

export function statusLabel(status: string) {
  return PIPELINE.find(([id]) => id === canonical(status))?.[1] || "In progress";
}

export function statusIndex(status: string) {
  const key = canonical(status);
  const i = PIPELINE.findIndex(([id]) => id === key);
  // Unknown states stay on Submitted, so a blank status does not look pending.
  if (i < 0) return PIPELINE.findIndex(([id]) => id === "submitted");
  return i;
}

/** The one thing the client should do next. Team-owned steps stay quiet. */
export function nextAction(status: string, openDeliverable = false) {
  if (status === "pending_approval") return "Waiting for admin approval";
  if (status === "proposal_sent") return "Review proposal";
  if (status === "accepted") return "Pay in full";
  if (status === "in_production" && openDeliverable) return "Review deliverable";
  // Paid work is already underway. The client is not asked to accept or approve the plan again.
  if (status === "active" || status === "in_production" || status === "deposit_paid" || status === "paid") return "Open workspace";
  if (status === "delivered") return "Review deliverable";
  if (status === "complete" || status === "completed") return "Distribute";
  if (status === "deposit_paid") return "Project starts";
  return "Waiting on Rhozeland";
}

export function levelFor(points: number) {
  if (points >= 250) return "Gold";
  if (points >= 100) return "Silver";
  return "Bronze";
}

/** How far the balance is toward the next level. Gold stays full. */
export function levelTrack(points: number) {
  if (points >= 250) return { level: "Gold", next: "Gold", pct: 100, remain: 0 };
  if (points >= 100) return { level: "Silver", next: "Gold", pct: Math.round(((points - 100) / 150) * 100), remain: 250 - points };
  return { level: "Bronze", next: "Silver", pct: Math.round((points / 100) * 100), remain: 100 - points };
}

export function progressOf(status: string) {
  return Math.round((statusIndex(status) / (PIPELINE.length - 1)) * 100);
}

export type DashProject = {
  id: string;
  title: string;
  status: string;
  cover: string | null;
  unread: number;
  next: string;
};

export const DEMO_POINTS = 180;

export const DEMO_PROJECTS: DashProject[] = [
  // Clean still, not the noisy neon cover.
  { id: "preview", title: "Night Drive", status: "in_production", cover: "/images/documentary-frame.jpg", unread: 2, next: "Open workspace" },
  { id: "live-run", title: "Live Run", status: "proposal_sent", cover: "/images/cozal-holy-water-thumb.webp", unread: 0, next: "Review proposal" },
  { id: "solstalgia", title: "Solstalgia Mall", status: "delivered", cover: "/images/waitlist-solstalgia-card.jpg", unread: 1, next: "Review deliverable" },
];

export const DEMO_MESSAGES = [
  { id: "day", day: "Tuesday" },
  { id: "a", mine: false, name: "Rhozeland", body: "The opening shot is in. Have a look when you can.", time: "9:14", read: true },
  { id: "b", mine: true, name: "Ada", body: "Love the colour. Can the sky sit a little lower?", time: "9:40", read: true },
  { id: "c", mine: false, name: "Rhozeland", body: "Done. The new version is in Deliverables.", time: "11:02", read: false, file: "Opening-v2.jpg", thumb: "/images/cozal-holy-water-thumb.webp" },
];

export const DEMO_DELIVERABLE = {
  title: "Opening shot",
  version: 2,
  image: "/images/cozal-holy-water-thumb.webp",
  versions: ["Version 2 · today", "Version 1 · Monday"],
  comments: [{ at: "0:12", body: "Hold the opening one beat longer." }],
};

export const DEMO_PAY = [
  { id: "dep", label: "Full payment", kind: "The full project price, paid up front in CAD", amount: "CAD 2,500", status: "Due", receipt: "" },
  { id: "mile", label: "Change order", kind: "Edit and colour", amount: "CAD 1,200", status: "Paid", receipt: "Receipt" },
];

export const DEMO_NOTES = [
  { id: "n1", body: "Pre-production is the current phase. The shoot day is on the roadmap.", media: "/images/waitlist-solstalgia.jpg", time: "Dec 8" },
  { id: "n2", body: "Reference stills are in Files. This note stays with you and Rhozeland.", media: "", time: "Dec 6" },
];

export const DEMO_ALERTS = [
  { id: "1", body: "Night Drive is in production." },
  { id: "2", body: "A new message is waiting on Night Drive." },
];
