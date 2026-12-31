// HMAC helpers for calls from the Rhoze app. The secret never leaves the server.
// Signature is lowercase hex HMAC-SHA256 of the raw body, sent as X-Rhozeos-Signature.

export async function hmacHex(secret: string, raw: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyBodyHmac(secret: string, raw: string, header: string | null) {
  if (!secret || !header) return false;
  const expect = await hmacHex(secret, raw);
  return timingSafeEqual(expect, header.trim().toLowerCase());
}

export function allowedPitchUrl(value: string | null | undefined, appBase = "https://rhozeland.app") {
  try {
    const url = new URL(String(value || ""));
    if (url.protocol !== "https:") return "";
    const allowed = new URL(appBase);
    const hosts = new Set(["rhozeland.app", "www.rhozeland.app", allowed.host]);
    if (!hosts.has(url.host)) return "";
    if (!/^\/pitch\/[A-Za-z0-9._-]+$/.test(url.pathname)) return "";
    return `${url.origin}${url.pathname}`;
  } catch {
    return "";
  }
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

export const HANDOFF_FILE_LIMIT = 40;
export const HANDOFF_FILE_MAX_BYTES = 200 * 1024 * 1024;

export type StoredHandoffFile = {
  id: string;
  name?: string | null;
  kind?: string | null;
  storage_path?: string | null;
  size_bytes?: number | null;
  audience?: string | null;
};

/** Ticked, client-visible files. The caller signs storage paths; private paths never leave as urls. */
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

export function clientVisibleAudience(audience: string | null | undefined) {
  return audience === "team_and_client" || audience === "public";
}

export function mapRewardsLedger(rows: { kind?: string | null; amount?: number | null; ref_id?: string | null; created_at?: string | null }[] | null | undefined) {
  const ledger = (rows || []).map((row) => ({
    kind: String(row.kind || "").slice(0, 40),
    points: Math.trunc(Number(row.amount) || 0),
    reference: String(row.ref_id || "").slice(0, 120),
    created_at: String(row.created_at || ""),
  }));
  const balance = ledger.reduce((sum, row) => sum + row.points, 0);
  return { balance: Math.trunc(balance), recent: ledger.slice(0, 8), ledger };
}
