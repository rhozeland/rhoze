// File visibility and upload limits. Team-only rows never leave the server for a client.

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const CLIENT_AUDIENCES = ["team_and_client", "public"] as const;

export function clientCanSeeFile(audience: string | null | undefined, team: boolean) {
  if (team) return true;
  return audience === "team_and_client" || audience === "public";
}

export function visibleFiles<T extends { audience?: string | null }>(rows: T[] | null | undefined, team: boolean) {
  return (rows || []).filter((row) => clientCanSeeFile(row.audience, team));
}

/** Base64 grows by about a third. Reject before decoding a huge body. */
export function uploadTooLarge(base64: string, maxBytes = MAX_UPLOAD_BYTES) {
  const raw = String(base64 || "");
  const padding = raw.endsWith("==") ? 2 : raw.endsWith("=") ? 1 : 0;
  const bytes = Math.floor((raw.length * 3) / 4) - padding;
  return bytes > maxBytes;
}

export function isStoragePath(path: string | null | undefined) {
  const value = String(path || "");
  return Boolean(value) && value !== "external" && !value.startsWith("drive:");
}

/** A stored object belongs to this project only when it sits in that project's folder. */
export function pathInProject(path: string | null | undefined, releaseId: string) {
  const value = String(path || "");
  const id = String(releaseId || "");
  if (!id || !value.startsWith(`${id}/`)) return false;
  // `..` or a second slash trick would walk out of the project folder.
  if (value.includes("..") || value.includes("\\") || value.includes("//")) return false;
  return value.length > id.length + 1;
}
