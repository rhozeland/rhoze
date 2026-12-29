// Linked Google Docs sometimes land with a blank or unexpected audience.
// Treat those as team-wide so My Team can still show them.
export type DocAudience = "all" | "department" | "user" | "admin";

export function normalizeDocAudience(value: string | null | undefined): DocAudience {
  if (value === "department" || value === "user" || value === "admin" || value === "all") return value;
  return "all";
}
