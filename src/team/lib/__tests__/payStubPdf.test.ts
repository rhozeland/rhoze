import { describe, it, expect } from "vitest";
import { calcPayroll, DEFAULT_PROFILE, EMPTY_YTD } from "../payroll";
import { TAX_YEARS } from "../taxYears";
import { readFileSync } from "node:fs";
import { buildPayStubPdf, deductionYtd, grossPayExplanation, payStubPlainText, formatStubDate } from "../payStubPdf";
import { DEFAULT_PAYROLL_SETTINGS } from "../payrollSettings";

const person = { name: "Example Employee", email: "employee@example.com", job_title: "Example role", hourly_rate_cents: 2100, employment_status: "active" };
const period = { label: "Jan 4 to Jan 17, 2027", start_date: "2027-01-04", end_date: "2027-01-17", pay_date: "2027-01-22" };

function sampleStub() {
  const calc = calcPayroll({
    earnings_cents: 63_000,
    profile: { ...DEFAULT_PROFILE, province: "ON", vacation_pay_pct: 4, vacation_pay_mode: "paid_each_pay" },
    ytd: EMPTY_YTD,
    config: TAX_YEARS[2027],
  });
  return {
    ...calc,
    hourly_cents: 63_000,
    flat_cents: 0,
    revshare_cents: 0,
    worker_type: "employee",
    province: "ON",
    pay_frequency: 26,
    paid_at: "2027-01-22",
    paid_method: "e-transfer",
    paid_reference: "PAY-2027-01",
    ytd: { gross_cents: calc.gross_cents, vacation_cents: calc.vacation_cents, cpp_cents: calc.cpp_cents, cpp2_cents: calc.cpp2_cents, ei_cents: calc.ei_cents, fed_tax_cents: calc.fed_tax_cents, prov_tax_cents: calc.prov_tax_cents, net_cents: calc.net_cents, expense_cents: calc.expense_cents, employer_cpp_cents: calc.employer_cpp_cents, employer_ei_cents: calc.employer_ei_cents },
    breakdown: {
      hourly_lines: [{ deliverable: "Regular pay", type: "hourly", hours: 30, rate_cents: 2100, amount_cents: 63000 }],
      vacation_pay_pct: 4,
      hourly_rate_cents: 2100,
      job_title: "Example role",
    },
  };
}

describe("pay stub statement", () => {
  it("prints Ontario ESA wage statement items from real payroll data", () => {
    const stub = sampleStub();
    const text = payStubPlainText({ stub, person, period, employer: DEFAULT_PAYROLL_SETTINGS });
    expect(text).toContain("RHOZELAND MANIFESTO DESIGN INC.");
    expect(text).toContain("702481730RP0001");
    expect(text).toContain("PAY STATEMENT");
    expect(text).toContain("Jan 4, 2027 to Jan 17, 2027");
    expect(text).toContain("$21.00 / hour");
    expect(text).toContain("How gross pay was calculated");
    expect(text).toContain("30.00 hours x $21.00/hour = $630.00");
    expect(text).toContain("vacation pay of 4% x $630.00 = $25.20");
    expect(text).toContain("Canada Pension Plan contribution");
    expect(text).toContain("Employment Insurance premium");
    expect(text).toContain("Federal income tax withheld");
    expect(text).toContain("Ontario income tax withheld");
    expect(text).toContain("Room or board");
    expect(text).toContain("NET PAY");
    expect(text).toContain("$614.52");
    expect(text).toContain("Pay period");
    expect(text).toContain("Wage rate");
    expect(text).toContain("Gross wages and how they were calculated");
    expect(text).toContain("Each deduction and its purpose");
    expect(text).toContain("Net wages");
  });

  it("does not print sample marks or em dashes", () => {
    const stub = sampleStub();
    const text = payStubPlainText({ stub, person, period, employer: DEFAULT_PAYROLL_SETTINGS });
    expect(text).not.toMatch(/SAMPLE ONLY|EXAMPLE DATA|NOT A REAL PAYMENT/i);
    expect(text).not.toContain("NOT A REAL PAYMENT");
    expect(text).not.toContain("—");
    expect(formatStubDate(null)).not.toContain("—");
    expect(grossPayExplanation(stub)).not.toContain("—");
  });

  it("builds a PDF for a vacation-pay-only former employee", () => {
    const calc = calcPayroll({
      earnings_cents: 0,
      vacation_only_cents: 15_000,
      profile: { ...DEFAULT_PROFILE, province: "ON", pay_frequency: 12, vacation_pay_pct: 4 },
      ytd: EMPTY_YTD,
      config: TAX_YEARS[2027],
    });
    const stub = {
      ...calc,
      hourly_cents: 0, flat_cents: 0, revshare_cents: 0,
      worker_type: "employee", province: "ON", pay_frequency: 12,
      breakdown: { vacation_only: true, hourly_lines: [], vacation_pay_pct: 4, nonperiodic_tax_cents: calc.nonperiodic_tax_cents, nonperiodic_tax_method: calc.nonperiodic_tax_method, vacation_balance_recorded: false },
      ytd: { gross_cents: calc.gross_cents, vacation_cents: calc.vacation_cents, net_cents: calc.net_cents, vacation_balance_recorded: false },
    };
    const text = payStubPlainText({
      stub,
      person: { ...person, employment_status: "former" },
      period: { label: "January 2027", start_date: "2027-01-01", end_date: "2027-01-31", pay_date: "2027-01-31" },
      employer: DEFAULT_PAYROLL_SETTINGS,
    });
    expect(text).toContain("Vacation pay only");
    expect(text).toContain("Former employee");
    expect(text).toContain("No hours were worked in this period");
    expect(text).toContain("15% combined tax on vacation pay when vacation is not taken");
    expect(calc.cpp_cents).toBe(863);
    expect(calc.ei_cents).toBe(246);
    expect(calc.fed_tax_cents + calc.prov_tax_cents).toBe(2250);
    expect(calc.net_cents).toBe(11641);
    expect(text).toContain("$8.63");
    expect(text).toContain("$2.46");
    expect(text).toContain("$22.50");
    expect(text).toContain("$116.41");
    expect(text).not.toContain("Accrued vacation balance");
    expect(text).not.toContain("—");
    const doc = buildPayStubPdf({ stub, person: { ...person, employment_status: "former" }, period, employer: DEFAULT_PAYROLL_SETTINGS });
    expect(doc.output("arraybuffer").byteLength).toBeGreaterThan(500);
  });

  it("adds prior-period deductions into the year-to-date total", () => {
    const stub = sampleStub();
    const prior = { cpp_cents: 4000, ei_cents: 2000, fed_tax_cents: 4000, prov_tax_cents: 2400 };
    const priorTotal = prior.cpp_cents + prior.ei_cents + prior.fed_tax_cents + prior.prov_tax_cents;
    stub.expense_cents = 4200;
    stub.net_cents = stub.gross_cents - stub.deductions_cents + stub.expense_cents;
    stub.ytd = {
      cpp_cents: stub.cpp_cents + prior.cpp_cents,
      cpp2_cents: 0,
      ei_cents: stub.ei_cents + prior.ei_cents,
      fed_tax_cents: stub.fed_tax_cents + prior.fed_tax_cents,
      prov_tax_cents: stub.prov_tax_cents + prior.prov_tax_cents,
      gross_cents: stub.gross_cents + 80_000,
      // Net includes this period's reimbursement, so gross minus net is not the deduction total.
      net_cents: stub.net_cents + 70_000,
      expense_cents: 4200,
      vacation_cents: stub.vacation_cents,
      employer_cpp_cents: stub.employer_cpp_cents,
      employer_ei_cents: stub.employer_ei_cents,
    };
    expect(deductionYtd(stub)).toBe(stub.deductions_cents + priorTotal);
    expect(deductionYtd(stub)).not.toBe(stub.deductions_cents);
    expect(stub.ytd.gross_cents - stub.ytd.net_cents).not.toBe(deductionYtd(stub));
    expect(deductionYtd({ ytd: { gross_cents: stub.gross_cents, net_cents: stub.net_cents } })).toBeNull();
  });

  it("keeps year-to-date figures inside the net pay bar", () => {
    const source = readFileSync("src/team/lib/payStubPdf.ts", "utf8");
    expect(source).toContain("const BAR_PAD = 12");
    expect(source).toContain("ytd: W - M - BAR_PAD");
    expect(source).not.toContain("avatar");
  });
});
