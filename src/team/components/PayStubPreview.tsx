// On-screen pay statement. Logo only. No profile photo on this document.
// Imported QuickBooks stubs use this same layout as portal-generated stubs.
import logoColor from "@/assets/logo-color.png";
import { formatCents } from "../lib/format";
import { deductionYtd, formatStubDate, grossPayExplanation, ytdOrDash } from "../lib/payStubPdf";
import { importedIncomeTaxCents, isImportedStub, vacationBalanceCents } from "../lib/importedStub";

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
  const imported = isImportedStub(stub);
  const hours = (stub.breakdown?.hourly_lines || []).reduce((sum: number, line: any) => sum + (Number(line.hours) || 0), 0);
  const rate = person.hourly_rate_cents || stub.breakdown?.hourly_rate_cents || 0;
  const ytd = stub.ytd || {};
  const opening = Number(stub.breakdown?.opening_vacation_balance_cents ?? ytd.opening_vacation_balance_cents ?? 0);
  const balance = vacationBalanceCents(stub, opening);
  const showVacationBalance = stub.worker_type === "employee" && (opening > 0 || stub.vacation_accrued_cents || ytd.vacation_balance_cents != null || imported);
  const combinedTax = imported && !(Number(stub.prov_tax_cents) > 0);
  return (
    <article className="paystub-sheet" id="paystub-statement">
      <header className="paystub-sheet__head">
        <img src={logoColor} alt="" />
        <div>
          <strong>{employer.legal_name}</strong>
          <p>Operating as {employer.operating_name || "Rhozeland"} · {employer.address || "Toronto, Ontario, Canada"}</p>
          {employer.cra_payroll_account && <p>CRA payroll account {employer.cra_payroll_account}</p>}
        </div>
        <span>Pay statement</span>
      </header>
      {imported && <p className="paystub-sheet__carry">Carried over from QuickBooks</p>}
      <dl className="paystub-sheet__meta">
        <div><dt>Employee</dt><dd>{person.name}</dd></div>
        <div><dt>Pay period</dt><dd>{formatStubDate(period.start_date)} to {formatStubDate(period.end_date)}</dd></div>
        <div><dt>Pay date</dt><dd>{formatStubDate(period.pay_date)}</dd></div>
        <div><dt>Position</dt><dd>{person.job_title || "Team member"}</dd></div>
        <div><dt>Pay rate</dt><dd>{rate ? `${formatCents(rate)} / hour` : "See earnings"}</dd></div>
        <div><dt>Hours</dt><dd>{hours ? hours.toFixed(2) : "See earnings"}</dd></div>
      </dl>
      <div className="paystub-sheet__bar">Earnings</div>
      <table>
        <thead><tr><th>Item</th><th>Current</th><th>Year to date</th></tr></thead>
        <tbody>
          {(stub.hourly_cents || (!stub.flat_cents && !stub.vacation_cents)) ? (
            <tr><td>Regular pay</td><td>{formatCents(stub.hourly_cents || 0)}</td><td>{ytdOrDash(ytd.hourly_cents)}</td></tr>
          ) : null}
          {stub.flat_cents ? (
            <tr><td>{imported ? "Commission" : "Flat-fee deliverables"}</td><td>{formatCents(stub.flat_cents)}</td><td>{ytdOrDash(ytd.flat_cents)}</td></tr>
          ) : null}
          <tr><td>Vacation pay</td><td>{formatCents(stub.vacation_cents)}</td><td>{formatCents(ytd.vacation_cents ?? stub.vacation_cents)}</td></tr>
          <tr><td>Gross pay</td><td>{formatCents(stub.gross_cents)}</td><td>{formatCents(ytd.gross_cents ?? stub.gross_cents)}</td></tr>
        </tbody>
      </table>
      <p className="paystub-sheet__note">{grossPayExplanation(stub)}</p>
      <div className="paystub-sheet__bar">Deductions</div>
      <table>
        <thead><tr><th>Item</th><th>Current</th><th>Year to date</th></tr></thead>
        <tbody>
          <tr><td>Canada Pension Plan (CPP)</td><td>{formatCents(stub.cpp_cents)}</td><td>{ytdOrDash(ytd.cpp_cents)}</td></tr>
          {(stub.cpp2_cents || ytd.cpp2_cents) ? <tr><td>Second CPP (CPP2)</td><td>{formatCents(stub.cpp2_cents)}</td><td>{ytdOrDash(ytd.cpp2_cents)}</td></tr> : null}
          <tr><td>Employment Insurance (EI)</td><td>{formatCents(stub.ei_cents)}</td><td>{ytdOrDash(ytd.ei_cents)}</td></tr>
          {combinedTax ? (
            <tr><td>Income tax</td><td>{formatCents(importedIncomeTaxCents(stub))}</td><td>{ytdOrDash(ytd.fed_tax_cents)}</td></tr>
          ) : (
            <>
              <tr><td>Federal income tax</td><td>{formatCents(stub.fed_tax_cents)}</td><td>{ytdOrDash(ytd.fed_tax_cents)}</td></tr>
              <tr><td>{stub.province === "ON" || !stub.province ? "Ontario income tax" : `Provincial income tax (${stub.province})`}</td><td>{formatCents(stub.prov_tax_cents)}</td><td>{ytdOrDash(ytd.prov_tax_cents)}</td></tr>
            </>
          )}
          <tr><td>Room or board</td><td>{formatCents(0)}</td><td>{formatCents(0)}</td></tr>
          {/* Year-to-date deductions are the sum of the stored YTD deduction parts, never this cheque alone. */}
          <tr><td>Total deductions</td><td>{formatCents(stub.deductions_cents)}</td><td>{deductionYtd(stub) == null ? "—" : formatCents(deductionYtd(stub)!)}</td></tr>
        </tbody>
      </table>
      {Number(stub.expense_cents) > 0 && (
        <>
          <div className="paystub-sheet__bar">Non-taxable reimbursements</div>
          <table>
            <tbody>
              <tr><td>Expense reimbursement</td><td>{formatCents(stub.expense_cents)}</td><td>{ytdOrDash(ytd.expense_cents)}</td></tr>
            </tbody>
          </table>
        </>
      )}
      <table className="paystub-sheet__net-table">
        <tbody>
          <tr>
            <td>Net pay</td>
            <td>{formatCents(stub.net_cents)}</td>
            <td>{ytdOrDash(ytd.net_cents)}</td>
          </tr>
        </tbody>
      </table>
      {(stub.employer_cpp_cents != null || stub.employer_ei_cents != null) && (
        <>
          <div className="paystub-sheet__bar">Employer contributions</div>
          <table>
            <tbody>
              <tr><td>Employer CPP</td><td>{formatCents(stub.employer_cpp_cents || 0)}</td><td>{ytdOrDash(ytd.employer_cpp_cents)}</td></tr>
              <tr><td>Employer EI</td><td>{formatCents(stub.employer_ei_cents || 0)}</td><td>{ytdOrDash(ytd.employer_ei_cents)}</td></tr>
            </tbody>
          </table>
        </>
      )}
      {showVacationBalance && (
        <>
          <div className="paystub-sheet__bar">Vacation pay summary</div>
          <table>
            <tbody>
              {opening > 0 && (
                <tr><td>Opening vacation balance carried in</td><td>{formatCents(opening)}</td><td>{formatCents(opening)}</td></tr>
              )}
              <tr><td>Vacation accrued this period</td><td>{formatCents(stub.vacation_accrued_cents || 0)}</td><td>{formatCents(stub.vacation_accrued_cents || 0)}</td></tr>
              <tr><td>Vacation pay paid this period</td><td>{formatCents(stub.vacation_cents)}</td><td>{formatCents(ytd.vacation_cents ?? stub.vacation_cents)}</td></tr>
              <tr><td>Vacation balance after this pay</td><td>{formatCents(balance)}</td><td>{formatCents(balance)}</td></tr>
            </tbody>
          </table>
        </>
      )}
    </article>
  );
}
