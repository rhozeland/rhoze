// Same rules as src/create/points-contract.ts. RhozeOS signs with RHOZEOS_HANDOFF_SECRET.
const b64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return b64url(new Uint8Array(sig));
}

function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function serviceMessage(timestamp: string, method: "GET" | "POST", name: "points-balance" | "points-redeem", payload: string) {
  return `${timestamp}.${method}.${name}.${payload}`;
}

export async function serviceSignatureOk(secret: string, timestamp: string, signature: string, message: string, now = Date.now()) {
  const t = Number(timestamp);
  if (!secret || !signature || !Number.isFinite(t)) return false;
  if (Math.abs(now / 1000 - t) > 300) return false;
  return same(await hmac(secret, message), signature);
}

export function redeemBlock(points: number, pledgeCents: number): string | null {
  if (!Number.isInteger(points) || points < 1 || points > 1_000_000) return "bad_points";
  if (!Number.isInteger(pledgeCents) || pledgeCents < 1) return "pledge_cents_required";
  if (points > Math.floor(pledgeCents / 2)) return "over_half";
  return null;
}
