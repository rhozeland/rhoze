// Drive shares for large videos. The client gets a quiet, read-only grant on one file.

export type DrivePermission = {
  id?: string;
  type?: string;
  role?: string;
  emailAddress?: string;
};

/** Permission create URL. Google must not email the client when we share. */
export function driveShareCreateUrl(fileId: string) {
  const id = String(fileId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  return id ? `https://www.googleapis.com/drive/v3/files/${id}/permissions?sendNotificationEmail=false` : "";
}

/** Gateway path used by the workspace function. Same quiet share as the public Drive API. */
export function driveShareGatewayPath(fileId: string) {
  const id = String(fileId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  return id ? `/files/${id}/permissions?sendNotificationEmail=false` : "";
}

/** Read-only user grant. Writer or commenter would let the client change the file. */
export function driveShareBody(email: string) {
  return { type: "user" as const, role: "reader" as const, emailAddress: String(email || "").trim() };
}

export function driveShareIsSafe(url: string, body: { type?: string; role?: string }) {
  return url.includes("sendNotificationEmail=false") && body.type === "user" && body.role === "reader";
}

/** Drop the client grant when the row is team-only, or the client no longer has the project. */
export function shouldRevokeDriveShare(opts: { audience?: string | null; clientHasAccess: boolean }) {
  if (!opts.clientHasAccess) return true;
  const audience = String(opts.audience || "");
  return audience !== "team_and_client" && audience !== "public";
}

/** Find the client's own reader permission so we never delete the owner or the team. */
export function clientReaderPermissionId(permissions: DrivePermission[] | null | undefined, email: string) {
  const want = String(email || "").trim().toLowerCase();
  if (!want) return "";
  const hit = (permissions || []).find((row) =>
    row.type === "user"
    && String(row.emailAddress || "").trim().toLowerCase() === want
    && row.role === "reader"
    && row.id
  );
  return hit?.id || "";
}

export function drivePermissionsListPath(fileId: string) {
  const id = String(fileId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  return id ? `/files/${id}/permissions?fields=permissions(id,type,role,emailAddress)` : "";
}

export function drivePermissionDeletePath(fileId: string, permissionId: string) {
  const file = String(fileId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  const perm = String(permissionId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  return file && perm ? `/files/${file}/permissions/${perm}` : "";
}
