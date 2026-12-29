import { supabase } from "@/integrations/supabase/client";

// Hours and proof stay readable for approval. Rates come back only for the owner or finance.
export const TIMESHEET_ENTRY_SAFE_SELECT =
  "id, timesheet_id, day, deliverable, work_type, hours, start_time, end_time, notes, project_id, release_id, internal_area, huddle_objective_id, task_id, proof_url, drive_url, entry_kind, created_at";

export async function withEntryPay<T extends { id: string }>(sheetIds: string[], entries: T[]): Promise<(T & { rate_amount_cents: number; expense_cents: number })[]> {
  if (!sheetIds.length || !entries.length) return entries.map((entry) => ({ ...entry, rate_amount_cents: 0, expense_cents: 0 }));
  const { data } = await (supabase as any).rpc("timesheet_entries_pay", { p_sheet_ids: sheetIds });
  const pay = new Map((data ?? []).map((row: any) => [row.id, row]));
  return entries.map((entry) => {
    const row = pay.get(entry.id) as any;
    return { ...entry, rate_amount_cents: row?.rate_amount_cents ?? 0, expense_cents: row?.expense_cents ?? 0 };
  });
}
