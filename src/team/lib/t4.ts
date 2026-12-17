/**
 * T4 slip + T4 Summary figures from a year's pay stubs. Employees only —
 * contractors never appear. Amounts in cents.
 */
import type { TaxConfig } from "./payroll";

export type T4Stub = {
  user_id: string; worker_type: string; province?: string | null; gross_cents: number;
  cpp_cents: number; cpp2_cents: number; ei_cents: number; fed_tax_cents: number; prov_tax_cents: number;
  employer_cpp_cents: number; employer_ei_cents: number; pay_date: string;
};

export type T4Person = { name: string; sin_last4?: string | null; cpp_exempt?: boolean; ei_exempt?: boolean };

export type T4Slip = {
  user_id: string; name: string;
  box10_province: string; box12_sin_last4: string;
  box14_income_cents: number; box16_cpp_cents: number; box16a_cpp2_cents: number; box18_ei_cents: number;
  box22_tax_cents: number; box24_ei_insurable_cents: number; box26_cpp_pensionable_cents: number;
};

export type T4Summary = {
  slips: number; income_cents: number; cpp_cents: number; cpp2_cents: number; ei_cents: number; tax_cents: number;
  ei_insurable_cents: number; cpp_pensionable_cents: number; employer_cpp_cents: number; employer_ei_cents: number;
};

export function buildT4(stubs: T4Stub[], people: Map<string, T4Person>, config?: TaxConfig | null): { slips: T4Slip[]; summary: T4Summary } {
  const byUser = new Map<string, T4Stub[]>();
  for (const s of stubs) if (s.worker_type === "employee") byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);
  const maxInsurable = config ? Math.round(config.ei.max_insurable * 100) : Infinity;
  const maxPensionable = config ? Math.round(config.cpp.max_pensionable * 100) : Infinity;
  const summary: T4Summary = { slips: 0, income_cents: 0, cpp_cents: 0, cpp2_cents: 0, ei_cents: 0, tax_cents: 0, ei_insurable_cents: 0, cpp_pensionable_cents: 0, employer_cpp_cents: 0, employer_ei_cents: 0 };
  const slips: T4Slip[] = [];
  for (const [id, list] of byUser) {
    const person = people.get(id);
    const sum = (f: (s: T4Stub) => number) => list.reduce((t, s) => t + (f(s) || 0), 0);
    const income = sum((s) => s.gross_cents);
    const cpp = sum((s) => s.cpp_cents), ei = sum((s) => s.ei_cents);
    const latest = [...list].sort((a, b) => b.pay_date.localeCompare(a.pay_date))[0];
    const slip: T4Slip = {
      user_id: id, name: person?.name ?? "Team member",
      box10_province: latest?.province || "ON",
      // Only the last four digits are ever stored; blank when none are on file.
      box12_sin_last4: /^\d{4}$/.test(person?.sin_last4 ?? "") ? String(person?.sin_last4) : "",
      box14_income_cents: income, box16_cpp_cents: cpp, box16a_cpp2_cents: sum((s) => s.cpp2_cents), box18_ei_cents: ei,
      box22_tax_cents: sum((s) => s.fed_tax_cents + s.prov_tax_cents),
      box24_ei_insurable_cents: person?.ei_exempt && ei === 0 ? 0 : Math.min(income, maxInsurable),
      box26_cpp_pensionable_cents: person?.cpp_exempt && cpp === 0 ? 0 : Math.min(income, maxPensionable),
    };
    slips.push(slip);
    summary.slips += 1; summary.income_cents += slip.box14_income_cents; summary.cpp_cents += slip.box16_cpp_cents;
    summary.cpp2_cents += slip.box16a_cpp2_cents; summary.ei_cents += slip.box18_ei_cents; summary.tax_cents += slip.box22_tax_cents;
    summary.ei_insurable_cents += slip.box24_ei_insurable_cents; summary.cpp_pensionable_cents += slip.box26_cpp_pensionable_cents;
    summary.employer_cpp_cents += sum((s) => s.employer_cpp_cents); summary.employer_ei_cents += sum((s) => s.employer_ei_cents);
  }
  slips.sort((a, b) => a.name.localeCompare(b.name));
  return { slips, summary };
}

const esc = (v: string | number) => { const s = String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const d = (cents: number) => (cents / 100).toFixed(2);

export function t4Csv(year: string | number, employer: { legal_name: string; cra_payroll_account: string }, slips: T4Slip[], summary: T4Summary): string {
  const lines: (string | number)[][] = [
    [`T4 slips ${year}`, employer.legal_name, `Payroll account ${employer.cra_payroll_account}`],
    ["Employee", "Box 10 Province of employment", "Box 12 SIN (last 4 on file)", "Box 14 Employment income", "Box 16 Employee CPP", "Box 16A Employee CPP2", "Box 18 Employee EI", "Box 22 Income tax deducted", "Box 24 EI insurable earnings", "Box 26 CPP pensionable earnings"],
    ...slips.map((s) => [s.name, s.box10_province, s.box12_sin_last4, d(s.box14_income_cents), d(s.box16_cpp_cents), d(s.box16a_cpp2_cents), d(s.box18_ei_cents), d(s.box22_tax_cents), d(s.box24_ei_insurable_cents), d(s.box26_cpp_pensionable_cents)]),
    [],
    [`T4 Summary ${year}`],
    ["Number of T4 slips", summary.slips],
    ["Box 14 Employment income", d(summary.income_cents)],
    ["Box 16 Employees' CPP contributions", d(summary.cpp_cents)],
    ["Box 16A Employees' CPP2 contributions", d(summary.cpp2_cents)],
    ["Box 18 Employees' EI premiums", d(summary.ei_cents)],
    ["Box 22 Income tax deducted", d(summary.tax_cents)],
    ["Box 24 EI insurable earnings", d(summary.ei_insurable_cents)],
    ["Box 26 CPP pensionable earnings", d(summary.cpp_pensionable_cents)],
    ["Employer's CPP contributions (incl. CPP2)", d(summary.employer_cpp_cents)],
    ["Employer's EI premiums", d(summary.employer_ei_cents)],
    ["Total deductions reported", d(summary.cpp_cents + summary.cpp2_cents + summary.ei_cents + summary.tax_cents + summary.employer_cpp_cents + summary.employer_ei_cents)],
  ];
  return lines.map((l) => l.map(esc).join(",")).join("\n");
}
