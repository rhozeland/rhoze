// On-screen pay statement. Logo only. No profile photo on this document.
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
  const ytd = stub.ytd || {};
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
      <div className="paystub-sheet__bar">Earnings</div>
      <table>
        <thead><tr><th>Item</th><th>Current</th><th>Year to date</th></tr></thead>
        <tbody>
          <tr><td>Regular pay</td><td>{formatCents(stub.hourly_cents || stub.gross_cents - stub.vacation_cents)}</td><td>{formatCents((ytd.gross_cents ?? stub.gross_cents) - (ytd.vacation_cents ?? stub.vacation_cents))}</td></tr>
          <tr><td>Vacation pay</td><td>{formatCents(stub.vacation_cents)}</td><td>{formatCents(ytd.vacation_cents ?? stub.vacation_cents)}</td></tr>
          <tr><td>Gross pay</td><td>{formatCents(stub.gross_cents)}</td><td>{formatCents(ytd.gross_cents ?? stub.gross_cents)}</td></tr>
        </tbody>
      </table>
      <p className="paystub-sheet__note">{grossPayExplanation(stub)}</p>
      <div className="paystub-sheet__bar">Deductions</div>
      <table>
        <thead><tr><th>Item</th><th>Current</th><th>Year to date</th></tr></thead>
        <tbody>
          <tr><td>Canada Pension Plan (CPP)</td><td>{formatCents(stub.cpp_cents)}</td><td>{formatCents(ytd.cpp_cents ?? stub.cpp_cents)}</td></tr>
          {(stub.cpp2_cents || ytd.cpp2_cents) ? <tr><td>Second CPP (CPP2)</td><td>{formatCents(stub.cpp2_cents)}</td><td>{formatCents(ytd.cpp2_cents ?? stub.cpp2_cents)}</td></tr> : null}
          <tr><td>Employment Insurance (EI)</td><td>{formatCents(stub.ei_cents)}</td><td>{formatCents(ytd.ei_cents ?? stub.ei_cents)}</td></tr>
          <tr><td>Federal income tax</td><td>{formatCents(stub.fed_tax_cents)}</td><td>{formatCents(ytd.fed_tax_cents ?? stub.fed_tax_cents)}</td></tr>
          <tr><td>{stub.province === "ON" || !stub.province ? "Ontario income tax" : `Provincial income tax (${stub.province})`}</td><td>{formatCents(stub.prov_tax_cents)}</td><td>{formatCents(ytd.prov_tax_cents ?? stub.prov_tax_cents)}</td></tr>
          <tr><td>Room or board</td><td>{formatCents(0)}</td><td>{formatCents(0)}</td></tr>
          <tr><td>Total deductions</td><td>{formatCents(stub.deductions_cents)}</td><td>{formatCents(ytd.deductions_cents ?? (ytd.gross_cents != null && ytd.net_cents != null ? ytd.gross_cents - ytd.net_cents + (ytd.expense_cents ?? stub.expense_cents ?? 0) : stub.deductions_cents))}</td></tr>
        </tbody>
      </table>
      {Number(stub.expense_cents) > 0 && (
        <>
          <div className="paystub-sheet__bar">Non-taxable reimbursements</div>
          <table>
            <tbody>
              <tr><td>Expense reimbursement</td><td>{formatCents(stub.expense_cents)}</td><td>{formatCents(ytd.expense_cents ?? stub.expense_cents)}</td></tr>
            </tbody>
          </table>
        </>
      )}
      <table className="paystub-sheet__net-table">
        <tbody>
          <tr>
            <td>Net pay</td>
            <td>{formatCents(stub.net_cents)}</td>
            <td>{formatCents(ytd.net_cents ?? stub.net_cents)}</td>
          </tr>
        </tbody>
      </table>
      {(stub.employer_cpp_cents != null || stub.employer_ei_cents != null) && (
        <>
          <div className="paystub-sheet__bar">Employer contributions</div>
          <table>
            <tbody>
              <tr><td>Employer CPP</td><td>{formatCents(stub.employer_cpp_cents || 0)}</td><td>{formatCents(ytd.employer_cpp_cents ?? stub.employer_cpp_cents ?? 0)}</td></tr>
              <tr><td>Employer EI</td><td>{formatCents(stub.employer_ei_cents || 0)}</td><td>{formatCents(ytd.employer_ei_cents ?? stub.employer_ei_cents ?? 0)}</td></tr>
            </tbody>
          </table>
        </>
      )}
      {(Number(stub.breakdown?.opening_vacation_balance_cents) > 0 || stub.ytd?.vacation_balance_cents != null) && (
        <>
          <div className="paystub-sheet__bar">Vacation pay summary</div>
          <table>
            <tbody>
              {Number(stub.breakdown?.opening_vacation_balance_cents) > 0 && (
                <tr><td>Opening vacation balance carried in</td><td>{formatCents(stub.breakdown.opening_vacation_balance_cents)}</td><td>{formatCents(stub.breakdown.opening_vacation_balance_cents)}</td></tr>
              )}
              <tr><td>Vacation pay paid this period</td><td>{formatCents(stub.vacation_cents)}</td><td>{formatCents(ytd.vacation_cents ?? stub.vacation_cents)}</td></tr>
              {stub.ytd?.vacation_balance_cents != null && (
                <tr><td>Vacation balance after this pay</td><td>{formatCents(stub.ytd.vacation_balance_cents)}</td><td>{formatCents(stub.ytd.vacation_balance_cents)}</td></tr>
              )}
            </tbody>
          </table>
        </>
      )}
    </article>
  );
}
