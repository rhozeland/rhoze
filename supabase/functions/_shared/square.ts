// Square webhook signature. HMAC-SHA256 of the notification URL plus the raw body, base64.
// https://developer.squareup.com/docs/webhooks/step3validate

const enc = new TextEncoder();

export async function squareSignature(key: string, notificationUrl: string, rawBody: string) {
  const cryptoKey = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(notificationUrl + rawBody));
  let bin = "";
  const bytes = new Uint8Array(sig);
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

export function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

export function squareHost(environment: string | undefined) {
  return environment === "production" ? "https://connect.squareup.com" : "https://connect.squareupsandbox.com";
}

export const SQUARE_VERSION = "2026-11-18";
