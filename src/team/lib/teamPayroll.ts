import { supabase } from "@/integrations/supabase/client";
import { hasTeamAccess } from "./adminRules";

/** Roles that count as current team membership on payroll screens. */
export const PAYROLL_TEAM_ROLES = ["admin", "employee", "marketing"] as const;

export function isPayrollTeamRole(role: string | null | undefined) {
  return !!role && hasTeamAccess([role]);
}

/** Keep people who currently hold a team role. Community accounts stay off the list. */
export function filterCurrentTeamMembers<T extends { id?: string; user_id?: string }>(
  people: T[],
  teamIds: Iterable<string>,
) {
  const allowed = teamIds instanceof Set ? teamIds : new Set(teamIds);
  return people.filter((person) => allowed.has(person.id || person.user_id || ""));
}

/** Load current team member ids from user_roles. Does not delete leftover payroll rows. */
export async function loadCurrentTeamMemberIds(): Promise<string[]> {
  const { data: roles } = await supabase.from("user_roles").select("user_id, role").in("role", [...PAYROLL_TEAM_ROLES]);
  // Filter again in the browser so a client-only account never slips onto payroll.
  return Array.from(new Set((roles ?? []).filter((row: { role?: string; user_id?: string }) => isPayrollTeamRole(row.role)).map((row: { user_id: string }) => row.user_id)));
}
