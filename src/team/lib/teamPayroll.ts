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

/** Former staff can keep a client login and still be owed vacation as an employee. */
export function isPayableFormerEmployee(
  person: { employment_status?: string | null } | null | undefined,
  payroll: { worker_type?: string | null } | null | undefined,
) {
  return person?.employment_status === "former" && payroll?.worker_type === "employee";
}

/** Payroll run rows: current team members, plus former employees still owed vacation. */
export function filterPayrollRunPeople<T extends { id?: string; user_id?: string }>(
  people: T[],
  teamIds: Iterable<string>,
  formerEmployeeIds: Iterable<string>,
) {
  const allowed = new Set([...teamIds, ...formerEmployeeIds]);
  return people.filter((person) => allowed.has(person.id || person.user_id || ""));
}

/** Load current team member ids from user_roles. Does not delete leftover payroll rows. */
export async function loadCurrentTeamMemberIds(): Promise<string[]> {
  const { data: roles } = await supabase.from("user_roles").select("user_id, role").in("role", [...PAYROLL_TEAM_ROLES]);
  // Filter again in the browser so a client-only account never slips onto payroll.
  return Array.from(new Set((roles ?? []).filter((row: { role?: string; user_id?: string }) => isPayrollTeamRole(row.role)).map((row: { user_id: string }) => row.user_id)));
}
