// File visibility and upload limits. Team-only rows never leave the server for a client.

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const CLIENT_AUDIENCES = ["team_and_client", "public"] as const;

export function clientCanSeeFile(audience: string | null | undefined, team: boolean) {
  if (team) return true;
  return audience === "team_and_client" || audience === "public";
}

export function visibleFiles<T extends { audience?: string | null; deleted_at?: string | null }>(rows: T[] | null | undefined, team: boolean) {
  return (rows || []).filter((row) => !row.deleted_at && clientCanSeeFile(row.audience, team));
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

export type BrowseFile = {
  id?: string;
  audience?: string | null;
  drive_parent_id?: string | null;
  is_folder?: boolean | null;
  deleted_at?: string | null;
  mime_type?: string | null;
  size_bytes?: number | null;
  name?: string | null;
};

/** Newly attached existing folders stay team-only until the team opens them. */
export function defaultAttachAudience(existingFolder: boolean) {
  return existingFolder ? "team_only" : "team_and_client";
}

/** A child inherits team-only from its folder. Clients never see deleted rows. */
export function fileVisibleToClient(row: BrowseFile, team: boolean) {
  if (row.deleted_at) return team;
  return clientCanSeeFile(row.audience, team);
}

export function visibleBrowseFiles<T extends BrowseFile>(rows: T[] | null | undefined, team: boolean, parentId?: string | null) {
  return (rows || []).filter((row) => {
    if (!fileVisibleToClient(row, team)) return false;
    if (parentId === undefined) return true;
    const parent = row.drive_parent_id || null;
    return parentId ? parent === parentId : !parent;
  });
}

/** Videos and files over 15 MB open from Drive. The edge function never copies those bytes. */
export function shouldProxyDriveBytes(mime: string | null | undefined, sizeBytes: number | null | undefined) {
  const type = String(mime || "");
  if (type.startsWith("video/")) return false;
  const size = Number(sizeBytes || 0);
  if (size > MAX_UPLOAD_BYTES) return false;
  return true;
}

export function drivePreviewUrl(fileId: string | null | undefined) {
  const id = String(fileId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  return id ? `https://drive.google.com/file/d/${id}/preview` : "";
}

/** Share one file or one folder the team marked visible. Never share the whole project root by default. */
export function shouldShareDriveItem(opts: { teamChoseVisible: boolean; isProjectRoot: boolean }) {
  return opts.teamChoseVisible && !opts.isProjectRoot;
}

export function fileTypeLabel(mime: string | null | undefined, isFolder?: boolean | null) {
  if (isFolder) return "Folder";
  const type = String(mime || "");
  if (type.startsWith("video/")) return "Video";
  if (type.startsWith("image/")) return "Image";
  if (type.includes("pdf")) return "PDF";
  if (type.includes("document") || type.includes("word")) return "Doc";
  return "Document";
}
