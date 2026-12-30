import { formatStubDate } from "./payStubPdf";

type PeriodLike = { id?: string; label?: string; start_date: string; end_date: string; pay_date: string };

/** Imported stubs may have no timesheet period. Use the dates stored on the stub. */
export function resolveStubPeriod(stub: any, periods: Map<string, PeriodLike> | PeriodLike[]): PeriodLike & { label: string } {
  const map = periods instanceof Map ? periods : new Map(periods.map((period) => [period.id || "", period]));
  const linked = stub?.timesheet_period_id ? map.get(stub.timesheet_period_id) : null;
  if (linked) {
    return {
      label: linked.label || `${formatStubDate(linked.start_date)} to ${formatStubDate(linked.end_date)}`,
      start_date: linked.start_date,
      end_date: linked.end_date,
      pay_date: linked.pay_date,
    };
  }
  const start = stub?.period_start || stub?.breakdown?.period_start || stub?.breakdown?.qbo_period_start || null;
  const end = stub?.period_end || stub?.breakdown?.period_end || stub?.breakdown?.qbo_period_end || null;
  const pay = stub?.statement_pay_date || stub?.breakdown?.pay_date || stub?.breakdown?.qbo_pay_date || stub?.paid_at || stub?.created_at;
  if (start && end) {
    return {
      label: `${formatStubDate(start)} to ${formatStubDate(end)}`,
      start_date: start,
      end_date: end,
      pay_date: pay,
    };
  }
  return {
    label: pay ? `Pay date ${formatStubDate(pay)}` : "Pay date not set",
    start_date: start || pay,
    end_date: end || pay,
    pay_date: pay,
  };
}
