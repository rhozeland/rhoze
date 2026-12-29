// Audience stays on the four stored values. Tabs only decide where a readable doc is listed.
export type DocAudience = "all" | "department" | "user" | "admin";
export type DocShelf = "readable" | "mine" | "department" | "team" | "admin" | "manage";

export type DocViewer = {
  id?: string | null;
  isAdmin?: boolean;
  department?: string | null;
};

export type ShelfDoc = {
  audience?: string | null;
  department?: string | null;
  target_user_id?: string | null;
  created_by?: string | null;
};

export function normalizeDocAudience(value: string | null | undefined): DocAudience {
  if (value === "department" || value === "user" || value === "admin" || value === "all") return value;
  // Production audiences are required, but a blank value still belongs on the team shelf.
  return "all";
}

/** Same read rule as the docs policy: admins see every row RLS already returned. */
export function docIsReadable(doc: ShelfDoc, viewer: DocViewer): boolean {
  if (!viewer.id) return false;
  if (viewer.isAdmin) return true;
  const audience = normalizeDocAudience(doc.audience);
  if (audience === "all") return true;
  if (audience === "user") return doc.target_user_id === viewer.id;
  if (audience === "department") return !!viewer.department && doc.department === viewer.department;
  if (audience === "admin") return viewer.department === "hr";
  return false;
}

/** Place a readable doc on a shelf. This never grants a doc the viewer cannot already read. */
export function docOnShelf(
  doc: ShelfDoc,
  shelf: DocShelf,
  viewer: DocViewer,
  manage?: { userId: string; department?: string | null; isAdmin?: boolean; isHr?: boolean; uploadedOnly?: boolean },
): boolean {
  if (!docIsReadable(doc, viewer)) return false;
  const audience = normalizeDocAudience(doc.audience);
  if (shelf === "readable") return true;
  if (shelf === "mine") return audience === "user" && doc.target_user_id === viewer.id;
  if (shelf === "department") return audience === "department" && !!viewer.department && doc.department === viewer.department;
  if (shelf === "team") return audience === "all";
  if (shelf === "admin") return audience === "admin";
  if (shelf === "manage" && manage) {
    if (manage.uploadedOnly) return doc.created_by === manage.userId;
    if (audience === "all") return true;
    if (audience === "user") return doc.target_user_id === manage.userId;
    if (audience === "department") return !!manage.department && doc.department === manage.department;
    if (audience === "admin") return !!manage.isAdmin || !!manage.isHr;
  }
  return false;
}
