import { hasTeamAccess } from "./adminRules";

/** `/team` and `/team/...` are the public addresses. The app itself lives on team.html and reads the hash. */
export function teamPortalUrl(pathname: string, search = "", hash = "") {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (!/^\/team(?:\/|$)/.test(path)) return null;
  const tail = path.replace(/^\/team\/?/, "");
  const nextHash = hash || (tail ? `#/${tail}` : "#/");
  return `/team.html${search}${nextHash}`;
}

export type PortalIntent = "team" | "client";
export function portalDestination(roles: readonly string[], intent: PortalIntent | null) {
  const team = hasTeamAccess(roles);
  if (intent === "team") return team ? "/" : null;
  if (intent === "client") return "/client/home";
  if (team && roles.includes("client")) return null;
  return team ? "/" : "/client/home";
}