// Rules for handing a finished project to RhozeOS distribution. No payments, no external calls.
/** The one place the RhozeOS app address lives. Override with VITE_RHOZEOS_APP_BASE. */
// Public links open rhozeland.app. A set env value wins. Preview hosts still cannot hijack the link.
const rhozeosRaw = String((import.meta as any).env?.VITE_RHOZEOS_APP_BASE || "https://rhozeland.app").replace(/\/+$/, "");
export const RHOZEOS_APP_BASE = /lovable\.app|atlas/i.test(rhozeosRaw) ? "https://rhozeland.app" : rhozeosRaw;
export type PitchProject = { id: string; title?: string | null; cover_url?: string | null; creator_name?: string | null; slug?: string | null };
/** Share project metadata in the pitch link even when the optional hand-off record cannot be saved. */
export function pitchUrl(project: PitchProject, form: HandoffForm) {
  const params = new URLSearchParams({ from: "rhozeland", id: project.id, t: (project.title || "").slice(0, 120) });
  try {
    if (project.cover_url && /^https:\/\//i.test(project.cover_url) && new URL(project.cover_url).protocol === "https:") params.set("c", project.cover_url);
  } catch { /* Relative or invalid artwork URLs must not travel to the other app. */ }
  params.set("by", project.creator_name || "");
  params.set("p", form.pitch.trim().slice(0, 140));
  if (form.goal.trim()) params.set("g", String(buildHandoff(project.id, form).row?.goal_cad ?? form.goal.trim()));
  params.set("s", project.slug || "");
  // Every pitch CTA opens the one RhozeOS pitch page; the project travels in the query.
  return `${RHOZEOS_APP_BASE}/pitch?${params}`;
}
// Public name is Rhoze. Rewards travel as Rhoze points, not credits.
export const HANDOFF_CONFIRM = "Open this project on Rhoze. Your project page and Rhoze points come with you.";
export const PITCH_MAX = 140;
const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export type HandoffForm = { pitch: string; goal: string; openForBackers: boolean; tokenOn: boolean; tokenAddress: string };
// Backers stay closed until the creator turns the switch on, including on a later update.
export const defaultHandoffForm = (pitch = ""): HandoffForm => ({ pitch: pitch.slice(0, PITCH_MAX), goal: "", openForBackers: false, tokenOn: false, tokenAddress: "" });

export type HandoffRow = { project_id: string; pitch: string; goal_cad: number | null; open_for_backers: boolean; token_address: string | null; status: "sent" };

/** Returns the row to save, or a plain-language error. The goal and the token link are both optional. */
export function buildHandoff(projectId: string, f: HandoffForm): { row?: HandoffRow; error?: string } {
  const pitch = f.pitch.trim();
  if (!pitch) return { error: "Add a one-line pitch." };
  if (pitch.length > PITCH_MAX) return { error: `Keep the pitch under ${PITCH_MAX} characters.` };
  let goal: number | null = null;
  if (f.goal.trim()) {
    goal = Number(f.goal.replace(/[,$\s]/g, ""));
    if (!Number.isFinite(goal) || goal <= 0) return { error: "Enter the funding goal as a number, or leave it empty." };
    goal = Math.round(goal * 100) / 100;
  }
  let token: string | null = null;
  if (f.tokenOn) {
    token = f.tokenAddress.trim();
    if (!SOLANA_ADDRESS.test(token)) return { error: "That token address doesn't look right. Paste it again or switch the token link off." };
  }
  return { row: { project_id: projectId, pitch, goal_cad: goal, open_for_backers: f.openForBackers, token_address: token, status: "sent" } };
}
