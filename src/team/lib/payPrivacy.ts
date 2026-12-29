// Who may see a pay figure. Admin alone is not enough.
export function canSeePay(opts: {
  viewerId: string | null | undefined;
  subjectId: string | null | undefined;
  hasFinance: boolean;
}): boolean {
  if (!opts.viewerId || !opts.subjectId) return false;
  if (opts.viewerId === opts.subjectId) return true;
  return !!opts.hasFinance;
}

export const PROFILE_SAFE_SELECT =
  "id, display_name, alias, pronouns, bio, email, avatar_url, department, job_title, employment_status, started_at, ended_at, work_type, program, phone, address, date_of_birth, emergency_contact_name, emergency_contact_relation, emergency_contact_phone";
