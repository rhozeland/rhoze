// On-screen pay statement. The PDF uses the same fields and the repo logo.
import logoColor from "@/assets/logo-color.png";
import { formatCents } from "../lib/format";
import { formatStubDate, grossPayExplanation } from "../lib/payStubPdf";

export default function PayStubPreview({
  stub,
  person,
  period,
  employer,
}: {
  stub: any;
  person: { name: string; job_title?: string | null; hourly_rate_cents?: number | null };
  period: { start_date: string; end_date: string; pay_date: string };
  employer: { legal_name: string; operating_name?: string | null; cra_payroll_account?: string | null; address?: string | null };
}) {
  const hours = (stub.breakdown?.hourly_lines || []).reduce((sum: number, line: any) => sum + (Number(line.hours) || 0), 0);
  const rate = person.hourly_rate_cents || stub.breakdown?.hourly_rate_cents || 0;
  return (
    <article className="paystub-sheet">
      <header className="paystub-sheet__head">
        <img src={logoColor} alt="" />
        <div>
          <strong>{employer.legal_name}</strong>
          <p>Operating as {employer.operating_name || "Rhozeland"} · {employer.address || "Toronto, Ontario, Canada"}</p>
          {employer.cra_payroll_account && <p>CRA payroll account {employer.cra_payroll_account}</p>}
        </div>
        <span>Pay statement</span>
      </header>
      <dl className="paystub-sheet__meta">
        <div><dt>Employee</dt><dd>{person.name}</dd></div>
        <div><dt>Pay period</dt><dd>{formatStubDate(period.start_date)} to {formatStubDate(period.end_date)}</dd></div>
        <div><dt>Pay date</dt><dd>{formatStubDate(period.pay_date)}</dd></div>
        <div><dt>Position</dt><dd>{person.job_title || "Team member"}</dd></div>
        <div><dt>Pay rate</dt><dd>{rate ? `${formatCents(rate)} / hour` : "See earnings"}</dd></div>
        <div><dt>Hours</dt><dd>{hours.toFixed(2)}</dd></div>
      </dl>
      <table>
        <thead><tr><th>Earnings</th><th>Current</th></tr></thead>
        <tbody>
          <tr><td>Gross pay</td><td>{formatCents(stub.gross_cents)}</td></tr>
          <tr><td>Vacation pay</td><td>{formatCents(stub.vacation_cents)}</td></tr>
        </tbody>
      </table>
      <p className="paystub-sheet__note">{grossPayExplanation(stub)}</p>
      <table>
        <thead><tr><th>Deductions</th><th>Current</th></tr></thead>
        <tbody>
          <tr><td>Canada Pension Plan (CPP)</td><td>{formatCents(stub.cpp_cents)}</td></tr>
          <tr><td>Employment Insurance (EI)</td><td>{formatCents(stub.ei_cents)}</td></tr>
          <tr><td>Federal income tax</td><td>{formatCents(stub.fed_tax_cents)}</td></tr>
          <tr><td>Ontario income tax</td><td>{formatCents(stub.prov_tax_cents)}</td></tr>
          <tr><td>Room or board</td><td>{formatCents(0)}</td></tr>
          <tr><td>Total deductions</td><td>{formatCents(stub.deductions_cents)}</td></tr>
        </tbody>
      </table>
      <p className="paystub-sheet__net"><span>Net pay</span><strong>{formatCents(stub.net_cents)}</strong></p>
    </article>
  );
}
