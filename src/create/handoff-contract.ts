// Signed handoff from rhozeland.com to RhozeOS. The snapshot carries only what was ticked.
// Payment rows stay owner-private. Public fields never include amounts or rates.
// Keep in sync with supabase/functions/_shared/handoff-contract.ts.

export const HANDOFF_SCHEMA_VERSION = 1;

export type HandoffTicks = {
  roadmap: boolean;
  team: boolean;
  files: string[];
  payments: boolean;
  goalCad: number | null;
  deadline: string | null;
  backersGet: string;
};

export type RewardSlice = { kind: string; points: number; reference: string; created_at: string };

/** Identity that rhozeland.app uses to keep the same person, profile, and rewards. */
export type HandoffAccount = {
  user_id: string;
  email: string;
  email_verified: true;
  name: string;
  avatar_url: string | null;
  bio: string;
  socials: { website: string; portfolio: string; handle: string; instagram: string };
  points_balance: number;
  rewards: { total: number; recent: RewardSlice[] };
};

const httpsOnly = (value: string | null | undefined) => {
  const raw = String(value || "").trim();
  return /^https:\/\//i.test(raw) ? raw.slice(0, 500) : "";
};

/** Packs the signed-in person. Payroll, phone, and address stay behind. */
export function buildAccount(input: {
  user_id: string;
  email: string;
  name?: string | null;
  avatar_url?: string | null;
  bio?: string | null;
  website?: string | null;
  portfolio?: string | null;
  handle?: string | null;
  instagram?: string | null;
  ledger?: { kind?: string | null; points?: number | null; reference?: string | null; created_at?: string | null }[];
}): HandoffAccount {
  const ledger = input.ledger || [];
  const recent = ledger.slice(0, 8).map((row) => ({
    kind: String(row.kind || "").slice(0, 40),
    points: Math.trunc(Number(row.points) || 0),
    reference: String(row.reference || "").slice(0, 120),
    created_at: String(row.created_at || ""),
  }));
  const total = ledger.reduce((sum, row) => sum + (Number(row.points) || 0), 0);
  const instagram = httpsOnly(input.instagram) || String(input.instagram || "").trim().replace(/^@/, "").slice(0, 80);
  return {
    user_id: input.user_id,
    email: input.email,
    email_verified: true,
    name: String(input.name || "").trim().slice(0, 80),
    avatar_url: httpsOnly(input.avatar_url) || null,
    bio: String(input.bio || "").trim().slice(0, 500),
    socials: {
      website: httpsOnly(input.website),
      portfolio: httpsOnly(input.portfolio),
      handle: String(input.handle || "").trim().replace(/^@/, "").slice(0, 80),
      instagram,
    },
    points_balance: Math.trunc(total),
    rewards: { total: Math.trunc(total), recent },
  };
}

export type HandoffClaims = {
  iss: "rhozeland.com";
  aud: "rhozeos";
  sub: string;
  email: string;
  email_verified: true;
  handoff_id: string;
  snapshot_hash: string;
  schema_version: number;
  exp: number;
  jti: string;
  /** Points on the account at the moment the token was signed. */
  points_balance?: number;
};

/** RhozeOS signs this so rhozeland.com can open a session for the same email. */
export type RhozeosSignInClaims = {
  iss: "rhozeos";
  aud: "rhozeland.com";
  email: string;
  email_verified: true;
  exp: number;
  sub?: string;
  jti?: string;
};

const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlJson = (value: unknown) => b64url(new TextEncoder().encode(JSON.stringify(value)));

export async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return b64url(new Uint8Array(sig));
}

export async function signHandoff(secret: string, claims: HandoffClaims) {
  const body = `${b64urlJson({ alg: "HS256", typ: "JWT" })}.${b64urlJson(claims)}`;
  return `${body}.${await hmac(secret, body)}`;
}

export async function verifyHandoff(secret: string, token: string): Promise<HandoffClaims | null> {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const expect = await hmac(secret, `${h}.${p}`);
  if (expect.length !== s.length) return null;
  let diff = 0;
  for (let i = 0; i < expect.length; i++) diff |= expect.charCodeAt(i) ^ s.charCodeAt(i);
  if (diff) return null;
  const pad = p.length % 4 === 0 ? "" : "=".repeat(4 - (p.length % 4));
  const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.replace(/-/g, "+").replace(/_/g, "/") + pad), (c) => c.charCodeAt(0)))) as HandoffClaims;
  if (json.iss !== "rhozeland.com" || json.aud !== "rhozeos" || json.email_verified !== true) return null;
  if (json.exp * 1000 < Date.now()) return null;
  return json;
}

export async function verifyRhozeosSignIn(secret: string, token: string): Promise<RhozeosSignInClaims | null> {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s || !secret) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${h}.${p}`)));
  const expect = btoa(String.fromCharCode(...sig)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  if (expect.length !== s.length) return null;
  let diff = 0;
  for (let i = 0; i < expect.length; i++) diff |= expect.charCodeAt(i) ^ s.charCodeAt(i);
  if (diff) return null;
  const pad = p.length % 4 === 0 ? "" : "=".repeat(4 - (p.length % 4));
  const json = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(p.replace(/-/g, "+").replace(/_/g, "/") + pad), (c) => c.charCodeAt(0)))) as RhozeosSignInClaims;
  if (json.iss !== "rhozeos" || json.aud !== "rhozeland.com" || json.email_verified !== true) return null;
  if (!json.email || json.exp * 1000 < Date.now()) return null;
  return json;
}

type Source = {
  release_id: string;
  title: string;
  making: string;
  creator_name: string;
  cover_url: string | null;
  video_url?: string | null;
  cover_fallback?: boolean;
  categories: string[];
  phases: { title: string; deliverable?: string | null; due_on?: string | null; status: string; funded_percent?: number; order?: number; amount_cents?: number }[];
  team: { name: string; role?: string; email?: string | null }[];
  roles?: { name: string; count?: number }[];
  files: { id: string; name: string; url?: string; kind: string }[];
  payments: { label: string; status: string; paid_at: string | null; amount_cents: number }[];
  update?: boolean;
};

const httpsMedia = (value: string | null | undefined) => {
  const raw = String(value || "").trim();
  return /^https:\/\//i.test(raw) ? raw.slice(0, 500) : "";
};

/** Builds the payload RhozeOS imports. Unticked groups are omitted. Amounts stay out of public fields. */
export function buildSnapshot(src: Source, ticks: HandoffTicks, account?: HandoffAccount) {
  const cover = httpsMedia(src.cover_url);
  const video = httpsMedia(src.video_url);
  const snapshot = {
    schema_version: HANDOFF_SCHEMA_VERSION,
    source: "rhozeland",
    source_ref: src.release_id,
    // A later send for the same release is an update. The app reuses source_ref and fills the same pitch.
    update: src.update === true,
    project: {
      title: src.title.slice(0, 120),
      summary: src.making.slice(0, 4000),
      creator_name: src.creator_name.slice(0, 80),
      cover_url: cover || null,
      video_url: video || null,
      // True when the public page had no project cover and the stock hero loop was sent instead.
      cover_fallback: src.cover_fallback === true,
      categories: src.categories.slice(0, 8),
    },
    pitch: {
      goal_cad: ticks.goalCad,
      deadline_at: ticks.deadline,
      backers_get: ticks.backersGet.slice(0, 2000),
    },
    roadmap: ticks.roadmap ? src.phases.map(({ title, deliverable, due_on, status, funded_percent, order }, index) => ({
      title,
      deliverable: deliverable || "",
      due_on,
      status,
      funded_percent: Math.max(0, Math.min(100, Math.round(Number(funded_percent) || 0))),
      order: Number.isFinite(Number(order)) ? Number(order) : index,
    })) : [],
    team: ticks.team ? src.team.map(({ name, role }) => ({ name, role: role || "" })) : [],
    // Open roles such as Model and Photographer. The app reads snapshot.roles.
    roles: ticks.team ? (src.roles || []).map((role) => ({ name: String(role.name || "").slice(0, 120), count: Math.max(1, Math.trunc(Number(role.count) || 1)) })).filter((role) => role.name) : [],
    // File ids travel in the snapshot. Private storage paths stay on this server.
    files: src.files.filter((f) => ticks.files.includes(f.id)).map(({ id, name, url, kind }) => {
      const https = url && /^https:\/\//i.test(url) ? url : "";
      return https ? { id, name, kind, url: https } : { id, name, kind };
    }),
    payments: ticks.payments ? src.payments.map((p) => ({ ...p, visibility: "owner" as const, source: "square" as const })) : [],
    // The same person on both sites: verified email, public profile, and the points they have now.
    account: account || undefined,
  };
  return snapshot;
}

export const handoffRedirect = (appBase: string, token: string) => `${appBase.replace(/\/+$/, "")}/handoff?token=${encodeURIComponent(token)}`;
