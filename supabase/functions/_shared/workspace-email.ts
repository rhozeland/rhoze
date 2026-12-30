// Workspace email kill switch. Rollout stays on allowlist so real clients are not mailed.

export type EmailMode = "dry_run" | "allowlist" | "live";

/** Missing or unknown mode stays on allowlist. Live is an explicit launch choice. */
export function workspaceEmailMode(raw: string | null | undefined): EmailMode {
  const value = String(raw || "").trim().toLowerCase();
  if (value === "live" || value === "dry_run") return value;
  return "allowlist";
}

export function parseAllowlist(raw: string | null | undefined) {
  return String(raw || "")
    .split(/[,\s]+/)
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.includes("@"));
}

/** Team inboxes always pass. Other addresses need live mode, or an allowlist hit. */
export function maySendWorkspaceEmail(opts: {
  to: string;
  mode?: string | null;
  allowlist?: string | null;
  projectEnabled?: boolean | null;
}) {
  const to = String(opts.to || "").trim().toLowerCase();
  if (!to.includes("@")) return { send: false, reason: "missing recipient" };
  if (opts.projectEnabled === false) return { send: false, reason: "project email off" };
  const mode = workspaceEmailMode(opts.mode);
  if (mode === "dry_run") return { send: false, reason: "dry_run" };
  if (mode === "live") return { send: true, reason: "live" };
  if (to.endsWith("@rhozeland.com")) return { send: true, reason: "team" };
  if (parseAllowlist(opts.allowlist).includes(to)) return { send: true, reason: "allowlist" };
  return { send: false, reason: "allowlist" };
}
