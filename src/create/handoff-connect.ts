// Pure helpers for the Rhoze app handoff. Edge functions copy the same rules.
// Rhoze points have no cash value. Private storage paths never travel in the snapshot.

export const HANDOFF_FILE_LIMIT = 40;
export const HANDOFF_FILE_MAX_BYTES = 200 * 1024 * 1024;
export const HANDOFF_SIGNED_SECONDS = 10 * 60;

export type LedgerRow = {
  kind?: string | null;
  amount?: number | null;
  points?: number | null;
  ref_id?: string | null;
  reference?: string | null;
  created_at?: string | null;
};

export type RewardLine = { kind: string; points: number; reference: string; created_at: string };

/** Maps user_rewards_ledger rows onto the packet the Rhoze app already reads. */
export function mapRewardsLedger(rows: LedgerRow[] | null | undefined): { balance: number; recent: RewardLine[]; ledger: RewardLine[] } {
  const ledger = (rows || []).map((row) => ({
    kind: String(row.kind || "").slice(0, 40),
    points: Math.trunc(Number(row.amount ?? row.points) || 0),
    reference: String(row.ref_id || row.reference || "").slice(0, 120),
    created_at: String(row.created_at || ""),
  }));
  const balance = ledger.reduce((sum, row) => sum + row.points, 0);
  return { balance: Math.trunc(balance), recent: ledger.slice(0, 8), ledger };
}

/** Snapshot files carry ids. A private storage path is never a download link. */
export function snapshotFile(file: { id: string; name?: string | null; kind?: string | null; url?: string | null }) {
  const url = String(file.url || "").trim();
  const https = /^https:\/\//i.test(url) ? url.slice(0, 500) : "";
  return {
    id: String(file.id),
    name: String(file.name || "File").slice(0, 180),
    kind: String(file.kind || "file").slice(0, 40),
    ...(https ? { url: https } : {}),
  };
}

export function clientVisibleAudience(audience: string | null | undefined) {
  return audience === "team_and_client" || audience === "public";
}

export function pathInProject(path: string | null | undefined, releaseId: string) {
  const value = String(path || "");
  const id = String(releaseId || "");
  if (!id || !value.startsWith(`${id}/`)) return false;
  if (value.includes("..") || value.includes("\\") || value.includes("//")) return false;
  return value.length > id.length + 1;
}

export function isStoragePath(path: string | null | undefined) {
  const value = String(path || "");
  return Boolean(value) && value !== "external" && !value.startsWith("drive:");
}

export type StoredHandoffFile = {
  id: string;
  name?: string | null;
  kind?: string | null;
  storage_path?: string | null;
  size_bytes?: number | null;
  audience?: string | null;
};

/** Fixture-friendly copy of the handoff-files filter: ticked ids, client-visible rows, signed https links. */
export function listHandoffDownloads(
  stored: StoredHandoffFile[] | null | undefined,
  snapshotFiles: { id?: string | null }[] | null | undefined,
  releaseId: string,
  sign: (path: string) => string,
) {
  const ticked = new Set((snapshotFiles || []).map((file) => String(file.id || "")).filter(Boolean));
  return (stored || [])
    .filter((file) => ticked.has(file.id) && clientVisibleAudience(file.audience))
    .slice(0, HANDOFF_FILE_LIMIT)
    .map((file) => {
      const size = Number(file.size_bytes) || 0;
      const tooBig = size > HANDOFF_FILE_MAX_BYTES;
      const path = String(file.storage_path || "");
      const canSign = !tooBig && isStoragePath(path) && pathInProject(path, releaseId);
      const signedUrl = canSign ? String(sign(path) || "") : "";
      const https = /^https:\/\//i.test(signedUrl) ? signedUrl : "";
      return {
        id: file.id,
        name: file.name || "File",
        kind: file.kind || "file",
        size: size || null,
        url: https || null,
        open_on_rhozeland: !https,
      };
    });
}

/** Hex HMAC-SHA256 of the exact bytes the Rhoze app signed. */
export async function hmacHex(secret: string, raw: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyBodyHmac(secret: string, raw: string, header: string | null | undefined) {
  if (!secret || !header) return false;
  const expect = await hmacHex(secret, raw);
  return timingSafeEqual(expect, String(header).trim().toLowerCase());
}

const APP_HOSTS = new Set(["rhozeland.app", "www.rhozeland.app"]);

/** Only a Rhoze pitch URL may be written back onto the handoff row. */
export function allowedPitchUrl(value: string | null | undefined, appBase = "https://rhozeland.app") {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:") return "";
    const allowed = new URL(appBase);
    if (url.host !== allowed.host && !APP_HOSTS.has(url.host)) return "";
    if (!/^\/pitch\/[A-Za-z0-9._-]+$/.test(url.pathname)) return "";
    return `${url.origin}${url.pathname}`;
  } catch {
    return "";
  }
}

export type CompleteBody = {
  pitch_id?: string;
  pitch_url?: string;
  handoff_id?: string;
  source_ref?: string;
  release_id?: string;
  email?: string;
  token?: string;
  rhozeland_user_id?: string;
  rhozeos_user_id?: string;
};

export function parseCompleteBody(raw: unknown): CompleteBody {
  const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const text = (key: string) => String(body[key] || "").trim();
  return {
    pitch_id: text("pitch_id"),
    pitch_url: text("pitch_url"),
    handoff_id: text("handoff_id"),
    source_ref: text("source_ref") || text("rhozeland_handoff_id"),
    release_id: text("release_id"),
    email: text("email").toLowerCase(),
    token: text("token"),
    rhozeland_user_id: text("rhozeland_user_id"),
    rhozeos_user_id: text("rhozeos_user_id"),
  };
}

export function normalizeEmail(value: string | null | undefined) {
  return String(value || "").trim().toLowerCase();
}
