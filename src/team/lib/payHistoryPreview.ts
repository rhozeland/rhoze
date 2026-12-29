// Sample paystub history for preview screenshots. Names and amounts are invented.
import { calcPayroll, DEFAULT_PROFILE, EMPTY_YTD } from "./payroll";
import { TAX_YEARS } from "./taxYears";

const generatedCalc = calcPayroll({
  earnings_cents: 26_875,
  expense_cents: 4_200,
  profile: { ...DEFAULT_PROFILE, province: "ON", vacation_pay_pct: 4, vacation_pay_mode: "accrued" },
  ytd: EMPTY_YTD,
  config: TAX_YEARS[2026],
});

export const previewOpeningVacationCents = 18_000;

export const previewGeneratedStub = {
  id: "preview-stub-generated",
  source: "portal",
  timesheet_period_id: "preview-period-1",
  ...generatedCalc,
  hourly_cents: 21_875,
  flat_cents: 5_000,
  revshare_cents: 0,
  worker_type: "employee",
  province: "ON",
  pay_frequency: 26,
  paid_at: "2026-12-30",
  paid_method: "e-transfer",
  paid_reference: "PAY-2026-26",
  vacation_cents: 0,
  vacation_accrued_cents: 1_075,
  ytd: {
    gross_cents: generatedCalc.gross_cents,
    vacation_cents: 0,
    cpp_cents: generatedCalc.cpp_cents,
    cpp2_cents: generatedCalc.cpp2_cents,
    ei_cents: generatedCalc.ei_cents,
    fed_tax_cents: generatedCalc.fed_tax_cents,
    prov_tax_cents: generatedCalc.prov_tax_cents,
    deductions_cents: generatedCalc.deductions_cents,
    expense_cents: generatedCalc.expense_cents,
    employer_cpp_cents: generatedCalc.employer_cpp_cents,
    employer_ei_cents: generatedCalc.employer_ei_cents,
    net_cents: generatedCalc.net_cents,
    vacation_balance_cents: previewOpeningVacationCents + 1_075,
    opening_vacation_balance_cents: previewOpeningVacationCents,
    vacation_balance_recorded: true,
  },
  breakdown: {
    hourly_lines: [{ deliverable: "Regular pay", type: "hourly", hours: 8.75, rate_cents: 2500, amount_cents: 21875 }],
    flat_lines: [{ deliverable: "Harbor Lights title card", amount_cents: 5000 }],
    vacation_pay_pct: 4,
    hourly_rate_cents: 2500,
    job_title: "Sample role",
    opening_vacation_balance_cents: previewOpeningVacationCents,
    vacation_balance_recorded: true,
  },
};

// QuickBooks import shape: gross excludes reimbursements, tax is all federal,
// commission is flat_cents, vacation accrued is 0, and there is no timesheet period.
export const previewImportedStub = {
  id: "preview-stub-imported",
  source: "quickbooks",
  timesheet_period_id: null,
  period_start: "2026-11-02",
  period_end: "2026-11-15",
  statement_pay_date: "2026-11-20",
  gross_cents: 84_000,
  hourly_cents: 72_000,
  flat_cents: 12_000,
  revshare_cents: 0,
  vacation_cents: 0,
  vacation_accrued_cents: 0,
  vacation_payout_cents: 0,
  cpp_cents: 4_210,
  cpp2_cents: 0,
  ei_cents: 1_390,
  fed_tax_cents: 12_640,
  prov_tax_cents: 0,
  deductions_cents: 18_240,
  expense_cents: 3_500,
  net_cents: 69_260,
  employer_cpp_cents: 4_210,
  employer_ei_cents: 1_946,
  worker_type: "employee",
  province: "ON",
  pay_frequency: 26,
  paid_at: "2026-11-20",
  paid_method: "direct deposit",
  paid_reference: "QB-2026-22",
  created_at: "2026-11-20T12:00:00Z",
  ytd: {
    gross_cents: 612_000,
    cpp_cents: 28_400,
    ei_cents: 9_100,
    fed_tax_cents: 71_200,
    prov_tax_cents: 0,
    // Year-to-date net is gross minus deductions plus reimbursements.
    net_cents: 511_700,
    expense_cents: 8_400,
  },
  breakdown: {
    qbo_period_start: "2026-11-02",
    qbo_period_end: "2026-11-15",
    qbo_pay_date: "2026-11-20",
    opening_vacation_balance_cents: previewOpeningVacationCents,
    job_title: "Sample role",
  },
};

export const previewOlderImportedStub = {
  ...previewImportedStub,
  id: "preview-stub-imported-older",
  period_start: "2026-10-05",
  period_end: "2026-10-18",
  statement_pay_date: "2026-10-23",
  paid_at: "2026-10-23",
  paid_reference: "QB-2026-20",
  created_at: "2026-10-23T12:00:00Z",
  breakdown: {
    ...previewImportedStub.breakdown,
    qbo_period_start: "2026-10-05",
    qbo_period_end: "2026-10-18",
    qbo_pay_date: "2026-10-23",
  },
};

export const previewPayHistory = [previewGeneratedStub, previewImportedStub, previewOlderImportedStub];
