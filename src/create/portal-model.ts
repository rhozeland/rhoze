// Client portal words and demo records. Points are a thank-you balance, not a coin.

export const PIPELINE = [
  ["pending_approval", "Waiting for approval"],
  ["submitted", "Brief received"],
  ["in_review", "Rhozeland is reviewing"],
  ["proposal_sent", "Your estimate is ready"],
  ["accepted", "Ready to pay"],
  ["deposit_paid", "Payment received"],
  ["in_production", "Work is underway"],
  ["delivered", "Ready for your review"],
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
  if (status === "pending_approval") return "Waiting for approval";
  if (status === "proposal_sent") return "Approve the estimate";
  if (status === "accepted") return "Pay in full";
  if (status === "in_production" && openDeliverable) return "Review the cut";
  // Paid work is already underway. The client is not asked to accept or approve the plan again.
  if (status === "active" || status === "in_production" || status === "deposit_paid" || status === "paid") return "Open workspace";
  if (status === "delivered") return "Review the cut";
  if (status === "complete" || status === "completed") return "Distribute";
  return "Waiting on Rhozeland";
}

/** What happens after this stage, in the client's words. */
export function clientUpNext(status: string) {
  const key = canonical(status);
  if (key === "pending_approval") return "Rhozeland reviews the brief";
  if (key === "submitted" || key === "in_review") return "Your estimate arrives here";
  if (key === "proposal_sent") return "Approve the estimate";
  if (key === "accepted") return "Pay in full to start";
  if (key === "deposit_paid" || key === "in_production") return "Review the next cut when it arrives";
  if (key === "delivered") return "Approve the cut or ask for a change";
  return "Complete";
}

/** Scope lines become the included list. One sentence stays one item. */
export function proposalIncludes(scope: string | null | undefined) {
  const text = String(scope || "").trim();
  if (!text) return [] as string[];
  const lines = text.split(/\n+|•/).map((line) => line.replace(/^[-*]\s*/, "").trim()).filter(Boolean);
  return lines.length ? lines : [text];
}

export type ProposalPhase = { title: string; due_on?: string | null };

/** Proposal roadmap wins. Project phases fill in when the proposal left the plan empty. */
export function proposalTimeline(roadmap: unknown, phases: { title: string; due_on: string | null }[]) {
  const rows = Array.isArray(roadmap) ? roadmap : [];
  const fromProposal = rows.map((row) => {
    const item = row as { title?: string; name?: string; due_on?: string | null; due?: string | null };
    return { title: String(item.title || item.name || "").trim(), due_on: item.due_on || item.due || null };
  }).filter((row) => row.title);
  if (fromProposal.length) return fromProposal;
  return phases.map((phase) => ({ title: phase.title, due_on: phase.due_on }));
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
  { id: "live-run", title: "Live Run", status: "proposal_sent", cover: "/images/cozal-holy-water-thumb.webp", unread: 0, next: "Approve the estimate" },
  { id: "solstalgia", title: "Solstalgia Mall", status: "delivered", cover: "/images/waitlist-solstalgia-card.jpg", unread: 1, next: "Review the cut" },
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
  versions: ["Version 2 · Today", "Version 1 · Monday"],
  comments: [
    { at: "0:12", body: "Hold the opening one beat longer.", version: "Version 2 · Today" },
    { at: "0:04", body: "The first frame sits a little dark.", version: "Version 1 · Monday" },
  ],
};

export const DEMO_PAY = [
  { id: "dep", label: "Full payment", kind: "The full project price, paid up front in CAD", amount: "CAD 2,500", status: "Due", receipt: "" },
  { id: "mile", label: "Change order", kind: "Edit and colour", amount: "CAD 1,200", status: "Paid", receipt: "Receipt" },
];

export const DEMO_NOTES = [
  // Keep the demo note on the same phase as the paid roadmap.
  { id: "n1", body: "Production is the current phase. The shoot day is on the roadmap.", media: "/images/waitlist-solstalgia.jpg", time: "Dec 8" },
  { id: "n2", body: "Reference stills are in Files. This note stays with you and Rhozeland.", media: "", time: "Dec 6" },
];

export const DEMO_ALERTS = [
  { id: "1", body: "Night Drive is in production." },
  { id: "2", body: "A new message is waiting on Night Drive." },
];
