/**
 * Vacation-pay-only payments for a former employee.
 * These reuse pay_stubs.breakdown JSON, so no database migration is needed.
 */

export function isVacationOnlyStub(stub: { breakdown?: any } | null | undefined): boolean {
  return !!stub?.breakdown?.vacation_only;
}

/** Amount stored on a vacation-only stub, in cents. */
export function vacationOnlyAmountCents(stub: { vacation_cents?: number; breakdown?: any } | null | undefined): number {
  if (!isVacationOnlyStub(stub)) return 0;
  return Math.max(0, Math.round(stub?.vacation_cents || 0));
}

export type VacationOnlyPerson = {
  id: string;
  display_name?: string | null;
  alias?: string | null;
  email?: string | null;
  employment_status?: string | null;
  ended_at?: string | null;
  hourly_rate_cents?: number | null;
  job_title?: string | null;
  payment_method?: string | null;
};

/** Former employees can receive a vacation instalment without new hours or a new end date. */
export function isFormerEmployee(person: { employment_status?: string | null } | null | undefined): boolean {
  return person?.employment_status === "former";
}
