/** Team roster kept in the release `answers.team_roster` JSON: role, optional Solana wallet (format check only),
 *  suggested split and invite state per person. Entries are keyed by the team member's row id, never by name or
 *  email, because published answers are publicly readable. */
export type RosterState = "pending" | "joined";
export type RosterEntry = { key: string; role: string; wallet: string; split: number; state: RosterState; app?: string };
export type Application = { id: string; role_index: number; role_name: string; name: string; link?: string; availability?: string; status: string; files?: unknown };

export const OWNER_KEY = "owner";
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Empty is fine (the wallet is optional); otherwise it must look like a Solana address. Nothing is checked on-chain. */
export function walletError(value: string): string {
  const v = (value || "").trim();
  return !v || BASE58.test(v) ? "" : "That doesn't look like a Solana address (32 to 44 base58 characters).";
}

const pct = (n: unknown) => Math.max(0, Math.min(100, Math.round((Number(n) || 0) * 100) / 100));

/** One entry per current team key, owner first, dropping entries for people no longer on the team. */
export function normalizeRoster(value: unknown, keys: string[]): RosterEntry[] {
  const saved = Array.isArray(value) ? value : [];
  return [OWNER_KEY, ...keys.filter((k) => k && k !== OWNER_KEY)].map((key) => {
    const e: any = saved.find((x: any) => x && x.key === key) || {};
    const entry: RosterEntry = {
      key,
      role: String(e.role || (key === OWNER_KEY ? "Project lead" : "")).slice(0, 80),
      wallet: String(e.wallet || "").trim().slice(0, 44),
      split: pct(e.split),
      state: key === OWNER_KEY || e.state === "joined" ? "joined" : "pending",
    };
    if (typeof e.app === "string" && e.app) entry.app = e.app;
    return entry;
  });
}

export function splitTotal(entries: Pick<RosterEntry, "split">[]): number {
  return Math.round(entries.reduce((sum, e) => sum + (Number(e.split) || 0), 0) * 100) / 100;
}

/** The roster only counts as complete when the splits add up to exactly 100 and every wallet given is well formed. */
export function rosterStatus(entries: RosterEntry[]) {
  const total = splitTotal(entries);
  const walletsOk = entries.every((e) => !walletError(e.wallet));
  return { total, remaining: Math.round((100 - total) * 100) / 100, walletsOk, complete: total === 100 && walletsOk };
}

/** Invite links only work for published projects, because private projects cannot be opened by anyone else. */
export function inviteLink(origin: string, slug: string | null | undefined, key: string): string {
  return slug ? `${origin}/release/${encodeURIComponent(slug)}?invite=${encodeURIComponent(key)}` : "";
}

export function roleChoices(roles: unknown): string[] {
  const names = (Array.isArray(roles) ? roles : []).map((r: any) => String(r?.name || "").trim()).filter(Boolean);
  return Array.from(new Set(names));
}

/** Applications grouped by role in the project's role order, leaving out declined ones (saved or on this device). */
export function groupApplications(apps: Application[], localDeclined: string[] = []) {
  const groups: { role: string; index: number; list: Application[] }[] = [];
  for (const a of apps) {
    if (a.status === "declined" || localDeclined.includes(a.id)) continue;
    let g = groups.find((x) => x.index === a.role_index);
    if (!g) { g = { role: a.role_name, index: a.role_index, list: [] }; groups.push(g); }
    g.list.push(a);
  }
  return groups.sort((a, b) => a.index - b.index);
}

const DECLINED_KEY = "rz_declined_applications";
export function localDeclined(): string[] {
  try { const v = JSON.parse(localStorage.getItem(DECLINED_KEY) || "[]"); return Array.isArray(v) ? v.filter((x) => typeof x === "string") : []; } catch { return []; }
}
export function addLocalDeclined(id: string): string[] {
  const next = Array.from(new Set([...localDeclined(), id]));
  try { localStorage.setItem(DECLINED_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  return next;
}

/** Plain-language reason an application was not sent, from the database function's message. */
export function applyErrorText(message: string | undefined): string {
  const m = String(message || "");
  if (/not a brand project/i.test(m)) return "This project can't take applications yet. Message the creator from their profile instead.";
  if (/too many applications/i.test(m)) return "This project is getting a lot of applications right now. Try again in an hour.";
  if (/project not found|role not found/i.test(m)) return "This role is no longer open.";
  if (/link/i.test(m)) return "That link doesn't look right. Check it or leave it blank.";
  return "Your application could not be sent. Check your connection and try again.";
}
