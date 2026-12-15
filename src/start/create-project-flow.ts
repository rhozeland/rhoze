// Cohort Create Project flow. One step is one screen. Hire stays private.
// No vibe picker, no SmartBoard, no extra category chips, no call credits.

export const CATEGORIES = ["Music", "Film & Video", "Art & Design", "Fashion", "Brand campaigns"] as const;
export const HELP = ["Equipment", "Locations", "Permits", "Collaborators", "Production support", "Other needs"] as const;
export const CURRENCIES = ["CAD", "USD"] as const;
export const RATE_UNITS = ["per day", "per week", "per project", "per hour"] as const;
export const HIRE_BUTTON = "Send brief to Rhozeland";
export const CALL_LINE = "Book a 20-minute call.";
export const SKIP_LINE = "Continue without scheduling a consultation.";

export type Intent = "" | "create" | "hire";
export type StepId = "start" | "idea" | "details" | "team" | "conversation" | "review" | "confirm";
export type Role = {
  id: string; title: string; count: string; timing: string; amount: string; currency: string;
  rateUnit: string; discuss: boolean; location: string; responsibilities: string; skills: string;
};
export type Draft = {
  intent: Intent;
  title: string;
  creatorName: string;
  making: string;
  categories: string[];
  bannerPosition: number;
  referenceLink: string;
  budget: string;
  currency: string;
  budgetUnsure: boolean;
  estimateHelp: boolean;
  timing: string;
  timingFlexible: boolean;
  place: string;
  visibility: "" | "public" | "private";
  team: string[];
  people: string[];
  roles: Role[];
  call: "" | "schedule" | "skip";
  slot: string;
  help: string[];
  nextMilestone: string;
  involve: string[];
};

export const EMPTY: Draft = {
  intent: "", title: "", creatorName: "", making: "", categories: [], bannerPosition: 50, referenceLink: "",
  budget: "", currency: "CAD", budgetUnsure: false, estimateHelp: false, timing: "", timingFlexible: false, place: "",
  visibility: "", team: [], people: [], roles: [], call: "", slot: "", help: [], nextMilestone: "", involve: [],
};

const LABELS: Record<StepId, string> = {
  start: "Start", idea: "Your idea", details: "Details", team: "Team", conversation: "Conversation", review: "Publishing review", confirm: "Confirm Project",
};
export const stepLabel = (id: StepId) => LABELS[id];

export function stepsFor(d: Draft): StepId[] {
  const base: StepId[] = ["start", "idea", "details", "team", "conversation"];
  if (d.intent === "create" && d.visibility === "public") return [...base, "review", "confirm"];
  return [...base, "confirm"];
}

export function applyIntent(d: Draft, intent: Intent): Draft {
  if (intent === "hire") return { ...d, intent, visibility: "private", estimateHelp: true, team: d.team.filter((t) => t !== "open_roles") };
  return { ...d, intent, estimateHelp: false };
}

const https = (v: string) => /^https?:\/\/\S+$/i.test(v.trim());

export function roleErrors(r: Role): Record<string, string> {
  const out: Record<string, string> = {};
  if (!r.title.trim()) out.title = "Add a role title.";
  if (!r.count.trim() || Number(r.count) < 1) out.count = "Add how many people.";
  if (!r.discuss && !r.amount.trim()) out.amount = "Add compensation, or mark it to be discussed.";
  if (!r.location.trim()) out.location = "Add a location or remote arrangement.";
  if (!r.responsibilities.trim()) out.responsibilities = "Describe what this person will do.";
  return out;
}

/** Public role shape. Compensation never leaves the owner view. */
export function publicRole(r: Role) {
  return {
    name: r.title.trim(),
    count: Math.max(1, Number(r.count) || 1),
    location: r.location.trim(),
    timing: r.timing.trim(),
    description: r.responsibilities.trim(),
    requirements: r.skills.trim(),
  };
}

export function stepErrors(step: StepId, d: Draft): Record<string, string> {
  if (step === "start") return d.intent ? {} : { intent: "Choose a starting point." };
  if (step === "idea") {
    const out: Record<string, string> = {};
    if (!d.title.trim()) out.title = "Name your project.";
    if (!d.making.trim()) out.making = "Write a few sentences about your project.";
    if (d.referenceLink.trim() && !https(d.referenceLink)) out.referenceLink = "Paste a full link.";
    return out;
  }
  if (step === "details") {
    if (d.intent === "hire") return {};
    return d.visibility ? {} : { visibility: "Choose how your project should appear." };
  }
  if (step === "team") {
    if (!d.team.length) return { team: "Choose who is involved." };
    if (d.team.includes("known") && !d.people.length) return { people: "Add a name or email, or clear that choice." };
    if (d.intent !== "hire" && d.team.includes("open_roles") && !d.roles.length) return { roles: "Add an open role, or clear that choice." };
    return {};
  }
  if (step === "conversation") {
    if (!d.call) return { call: "Choose a call, or skip it." };
    if (d.call === "schedule" && !d.slot) return { slot: "Pick a time." };
    return {};
  }
  if (step === "review") {
    const out: Record<string, string> = {};
    if (!d.nextMilestone.trim()) out.nextMilestone = "Add the current phase or next milestone.";
    if (!d.involve.length) out.involve = "Add at least one way to get involved.";
    return out;
  }
  return {};
}

export function resumeIndex(saved: number, d: Draft) {
  const steps = stepsFor(d);
  const wanted = Number.isInteger(saved) ? Math.min(Math.max(saved, 0), steps.length - 1) : 0;
  for (let i = 0; i < wanted; i++) if (Object.keys(stepErrors(steps[i], d)).length) return i;
  return wanted;
}

export function readSaved(raw: string | null): { draft: Draft; index: number } {
  try {
    const data = JSON.parse(raw || "") as { draft?: Partial<Draft>; index?: number };
    const draft: Draft = { ...EMPTY, ...(data.draft || {}) };
    draft.categories = (draft.categories || []).filter((c) => (CATEGORIES as readonly string[]).includes(c));
    draft.team = Array.isArray(draft.team) ? draft.team : [];
    draft.people = Array.isArray(draft.people) ? draft.people.filter((p) => typeof p === "string").slice(0, 12) : [];
    draft.roles = Array.isArray(draft.roles) ? draft.roles.slice(0, 12) : [];
    draft.help = Array.isArray(draft.help) ? draft.help : [];
    draft.involve = Array.isArray(draft.involve) ? draft.involve : [];
    if (draft.intent === "hire") draft.visibility = "private";
    return { draft, index: resumeIndex(Number(data.index), draft) };
  } catch {
    return { draft: { ...EMPTY }, index: 0 };
  }
}

/** Team-facing summary. Reference links and pay stay out of the public project answers. */
export function briefMessage(d: Draft, email: string) {
  const lines = [
    d.intent === "hire" ? "Brief: discuss hiring Rhozeland" : "Brief: create project",
    `Project: ${d.title.trim()}`,
    d.creatorName.trim() && `From: ${d.creatorName.trim()}`,
    email && `Email: ${email}`,
    d.making.trim() && d.making.trim(),
    d.categories.length && `Categories: ${d.categories.join(", ")}`,
    d.intent === "hire" ? "Visibility: private" : d.visibility && `Visibility: ${d.visibility}`,
    d.estimateHelp && "Estimate help: yes",
    d.timing && `Timing: ${d.timing}${d.timingFlexible ? " (flexible)" : ""}`,
    d.place && `Place: ${d.place}`,
    d.call === "schedule" && d.slot && `Call requested: ${d.slot}`,
    d.help.length && `Help: ${d.help.join(", ")}`,
    d.roles.length && `Open roles: ${d.roles.map((r) => r.title).filter(Boolean).join(", ")}`,
  ];
  return lines.filter(Boolean).join("\n");
}

/** A filled brief for screenshots and local review. It never talks to the database. */
export function demoDraft(kind: "create" | "hire"): Draft {
  const hire = kind === "hire";
  return {
    ...EMPTY,
    intent: kind,
    title: "Night Drive",
    creatorName: "Ada",
    making: "A night film told in one drive. Warm grade, one location, a small crew.",
    categories: ["Film & Video", "Music"],
    referenceLink: "https://rhozeland.com",
    budgetUnsure: true,
    estimateHelp: hire,
    timing: "Fall 2026",
    timingFlexible: true,
    place: "Toronto, or remote",
    visibility: hire ? "private" : "public",
    team: hire ? ["just_me", "rhozeland"] : ["known", "open_roles"],
    people: ["Sam"],
    roles: hire ? [] : [{
      id: "role-editor", title: "Editor", count: "1", timing: "About two days", amount: "", currency: "CAD",
      rateUnit: "per day", discuss: true, location: "Remote", responsibilities: "Cut the night drive into one piece.", skills: "Editing",
    }],
    call: "schedule",
    slot: "2026-12-18T15:00:00.000Z",
    help: ["Locations", "Production support"],
    nextMilestone: "Pre-production",
    involve: ["Funding"],
  };
}

export function publicAnswers(d: Draft) {
  return {
    flow: "designlab",
    intent: d.intent,
    visibility: d.intent === "hire" ? "private" : d.visibility,
    description: d.making.trim(),
    making: d.making.trim(),
    categories: d.categories,
    banner_position: d.bannerPosition,
    story: "",
    cultural_context: "",
    rhozeland_contribution: "",
    roles: d.roles.map(publicRole),
    next_milestone: d.nextMilestone.trim(),
    involve: d.involve,
  };
}
