// Calls Square with a pasted access token, or through Lovable's Square connector.
// The connector keeps the Square token in the gateway, so the project never needs that token.
import { SQUARE_GATEWAY, SQUARE_VERSION, squareConnectionKey, squareHost } from "./square.ts";

export function squareReady() {
  if (Deno.env.get("SQUARE_ACCESS_TOKEN")) return true;
  return Boolean(Deno.env.get("LOVABLE_API_KEY") && squareConnectionKey(Deno.env.get("SQUARE_API_KEY"), Deno.env.get("SQUARE_LIVE_API_KEY")));
}

export async function squareFetch(path: string, init: RequestInit = {}) {
  const token = Deno.env.get("SQUARE_ACCESS_TOKEN") || "";
  const headers = new Headers(init.headers);
  headers.set("Square-Version", SQUARE_VERSION);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
    return fetch(`${squareHost(Deno.env.get("SQUARE_ENVIRONMENT"))}${path}`, { ...init, headers });
  }
  const lovable = Deno.env.get("LOVABLE_API_KEY") || "";
  const connection = squareConnectionKey(Deno.env.get("SQUARE_API_KEY"), Deno.env.get("SQUARE_LIVE_API_KEY"));
  if (!lovable || !connection) throw new Error("Square is not connected.");
  headers.set("Authorization", `Bearer ${lovable}`);
  headers.set("X-Connection-Api-Key", connection);
  return fetch(`${SQUARE_GATEWAY}${path}`, { ...init, headers });
}
