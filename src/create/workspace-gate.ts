// Shared rules for the approval gate and the Distribute button.
// Demo query values let the owner preview each state without a database row.

export type WorkspaceDemo = "pending" | "approved" | "complete";

/** Maps `?demo=` to the client_status the workspace should pretend to be. */
export function workspaceDemoStatus(demo: string | null | undefined): string | null {
  if (demo === "pending") return "pending_approval";
  if (demo === "approved") return "active";
  if (demo === "complete") return "complete";
  return null;
}

/** Fake dashboard and preview rooms stay on the local Vite server. Production clients never see them. */
export function clientPreviewAllowed() {
  return import.meta.env.DEV;
}

/** The brief is in, and Rhozeland has not unlocked the shared room yet. */
export function isPendingApproval(status: string | null | undefined) {
  // brief is the older waiting status still stored on live /start rows.
  return status === "pending_approval" || status === "brief";
}

/** Finished work can leave for rhozeland.app. Both spellings are stored today. */
export function canDistribute(status: string | null | undefined) {
  return status === "complete" || status === "completed";
}

export type LinkRow = { status?: string | null; rhozeos_user_id?: string | null } | null | undefined;

/** How the account looks on this site after a handoff. */
export function linkState(row: LinkRow): "linked" | "sent" | "none" {
  if (!row) return "none";
  if (row.rhozeos_user_id || row.status === "linked") return "linked";
  return "sent";
}

export function linkLabel(state: "linked" | "sent" | "none") {
  if (state === "linked") return "Connected to rhozeland.app";
  if (state === "sent") return "Account included with Distribute";
  return "Not connected to rhozeland.app yet";
}
