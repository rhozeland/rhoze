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

/** Load current team member ids. Non-admins cannot read other people's roles, so this uses a team-only function. */
export async function loadCurrentTeamMemberIds(): Promise<string[]> {
  const { data, error } = await (supabase as any).rpc("team_member_ids");
  if (error) throw error;
  // The function returns ids only. Community and client accounts are never included.
  return Array.from(new Set((data ?? []).map((row: { user_id?: string } | string) => typeof row === "string" ? row : row.user_id).filter(Boolean)));
}
