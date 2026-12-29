import jsPDF from "jspdf";
import logoColor from "@/assets/logo-color.png";
import { formatCents } from "./format";
import { DEFAULT_PAYROLL_SETTINGS } from "./payrollSettings";
import { isImportedStub } from "./importedStub";

export type StubEmployer = { legal_name: string; operating_name?: string | null; cra_payroll_account?: string | null; address?: string | null };

type StubLike = {
  gross_cents: number; vacation_cents: number; cpp_cents: number; cpp2_cents: number;
  ei_cents: number; fed_tax_cents: number; prov_tax_cents: number; deductions_cents: number;
  net_cents: number; expense_cents: number; hourly_cents: number; flat_cents: number;
  revshare_cents: number; employer_cpp_cents?: number; employer_ei_cents?: number; worker_type: string; province: string; pay_frequency: number;
  paid_at?: string | null; paid_method?: string | null; paid_reference?: string | null;
  ytd?: any; breakdown?: any;
  vacation_accrued_cents?: number; vacation_payout_cents?: number;
  source?: string | null; timesheet_period_id?: string | null;
};

type PersonLike = {
  name: string; email?: string | null; job_title?: string | null;
  hourly_rate_cents?: number | null; employment_status?: string | null;
};

type PeriodLike = { label: string; start_date: string; end_date: string; pay_date: string };

// Logo colours used for the header stripe.
const PINK: [number, number, number] = [232, 121, 176];
const YELLOW: [number, number, number] = [255, 214, 0];
const ORANGE: [number, number, number] = [242, 140, 40];
const CYAN: [number, number, number] = [91, 184, 232];

const FREQ_LABEL: Record<number, string> = {
  52: "Weekly (52 pays / year)",
  26: "Biweekly (26 pays / year)",
  24: "Semi-monthly (24 pays / year)",
  12: "Monthly (12 pays / year)",
};

/** Paystub dates avoid dash characters so the statement stays easy to read aloud. */
/** Year-to-date deductions: CPP + CPP2 + EI + federal tax + provincial tax. Null when those YTD parts are missing. */
export function deductionYtd(stub: { ytd?: any }): number | null {
  const ytd = stub.ytd || {};
  const required = [ytd.cpp_cents, ytd.ei_cents, ytd.fed_tax_cents, ytd.prov_tax_cents];
  // A missing part means the year total is unknown. Do not copy this cheque into the YTD column.
  if (required.some((value) => value == null)) return null;
  return required.reduce((sum, value) => sum + (Number(value) || 0), 0) + (Number(ytd.cpp2_cents) || 0);
}

/** Show a stored YTD amount, or a dash when that year-to-date value was never saved. */
export function ytdOrDash(value: unknown): string {
  if (value == null || value === "") return "—";
  return formatCents(Number(value) || 0);
}

export function formatStubDate(d: string | null | undefined): string {
  if (!d) return "Not set";
  const raw = String(d).slice(0, 10);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T12:00:00`) : new Date(d);
  if (Number.isNaN(parsed.getTime())) return "Not set";
  return parsed.toLocaleDateString("en-CA", { year: "numeric", month: "short", day: "numeric" });
}

function periodRange(period: PeriodLike): string {
  return `${formatStubDate(period.start_date)} to ${formatStubDate(period.end_date)}`;
}

function hoursOf(stub: StubLike): number {
  const lines: any[] = stub.breakdown?.hourly_lines || [];
  return lines.reduce((sum, line) => sum + (Number(line.hours) || 0), 0);
}

function payRateLabel(stub: StubLike, person: PersonLike): string {
  if (stub.breakdown?.vacation_only) return "Vacation pay only";
  const lines: any[] = stub.breakdown?.hourly_lines || [];
  const rates = [...new Set(lines.map((l) => Number(l.rate_cents) || 0).filter((n) => n > 0))];
  if (rates.length === 1) return `${formatCents(rates[0])} / hour`;
  if (rates.length > 1) return "See earnings";
  if (person.hourly_rate_cents) return `${formatCents(person.hourly_rate_cents)} / hour`;
  if (stub.hourly_cents && hoursOf(stub) > 0) return `${formatCents(Math.round(stub.hourly_cents / hoursOf(stub)))} / hour`;
  if (stub.flat_cents) return "Flat fee";
  return "See earnings";
}

function statusLabel(stub: StubLike, person: PersonLike): string {
  const role = person.job_title || stub.breakdown?.job_title || (stub.worker_type === "employee" ? "Employee" : "Contractor");
  const former = person.employment_status === "former" || stub.breakdown?.vacation_only;
  if (stub.worker_type !== "employee") return `${role} · Contractor`;
  if (stub.breakdown?.vacation_only || former) return `${role} · Former employee`;
  const hourly = (stub.breakdown?.hourly_lines || []).length > 0 || !!stub.hourly_cents;
  return `${role} · Employee${hourly ? " (hourly)" : ""}`;
}

/** Ontario ESA: show how the gross wages on this statement were calculated. */
export function grossPayExplanation(stub: StubLike): string {
  if (stub.breakdown?.vacation_only) {
    return `How gross pay was calculated: vacation pay of ${formatCents(stub.vacation_cents)}. No hours were worked in this period.`;
  }
  const parts: string[] = [];
  const hourly: any[] = stub.breakdown?.hourly_lines || [];
  if (hourly.length) {
    hourly.forEach((line) => {
      const hours = Number(line.hours) || 0;
      const rate = Number(line.rate_cents) || 0;
      parts.push(`${hours.toFixed(2)} hours x ${formatCents(rate)}/hour = ${formatCents(line.amount_cents || 0)}`);
    });
  } else if (stub.hourly_cents) {
    parts.push(`hourly pay ${formatCents(stub.hourly_cents)}`);
  }
  if (stub.flat_cents) parts.push(`${isImportedStub(stub) ? "commission" : "flat-fee deliverables"} ${formatCents(stub.flat_cents)}`);
  if (stub.revshare_cents) parts.push(`revenue share ${formatCents(stub.revshare_cents)}`);
  const earnings = (stub.hourly_cents || 0) + (stub.flat_cents || 0) + (stub.revshare_cents || 0);
  if (stub.vacation_cents) {
    const pct = stub.breakdown?.vacation_pay_pct;
    if (stub.vacation_payout_cents || stub.breakdown?.vacation_only) {
      parts.push(`vacation pay of ${formatCents(stub.vacation_cents)}`);
    } else if (pct) {
      parts.push(`vacation pay of ${pct}% x ${formatCents(earnings)} = ${formatCents(stub.vacation_cents)}`);
    } else {
      parts.push(`vacation pay of ${formatCents(stub.vacation_cents)}`);
    }
  }
  if (!parts.length) return `How gross pay was calculated: gross wages ${formatCents(stub.gross_cents)}.`;
  return `How gross pay was calculated: ${parts.join(", plus ")}.`;
}

function deductionPurpose(kind: string, province: string): string {
  if (kind === "cpp") return "Canada Pension Plan contribution";
  if (kind === "cpp2") return "Second additional Canada Pension Plan contribution";
  if (kind === "ei") return "Employment Insurance premium";
  if (kind === "fed") return "Federal income tax withheld";
  if (kind === "fed15") return "Includes 15% combined tax on vacation pay when vacation is not taken";
  if (kind === "prov") return province === "ON" ? "Ontario income tax withheld, including Ontario Health Premium" : `${province} income tax withheld`;
  if (kind === "room") return "No room or board was provided";
  return "Payroll deduction";
}

/** Collect every printed string so tests can check ESA items and banned marks. */
export function payStubPlainText(opts: {
  stub: StubLike;
  person: PersonLike;
  period: PeriodLike;
  employer?: StubEmployer;
}): string {
  const stub = opts.stub;
  const employer = opts.employer ?? DEFAULT_PAYROLL_SETTINGS;
  const isEmployee = stub.worker_type === "employee";
  const lines = [
    employer.legal_name,
    employer.operating_name ? `Operating as ${employer.operating_name}` : "",
    employer.cra_payroll_account ? `CRA payroll account ${employer.cra_payroll_account}` : "",
    isEmployee ? "PAY STATEMENT" : "PAYMENT STATEMENT",
    opts.person.name,
    periodRange(opts.period),
    formatStubDate(opts.period.pay_date),
    statusLabel(stub, opts.person),
    payRateLabel(stub, opts.person),
    FREQ_LABEL[stub.pay_frequency] || `${stub.pay_frequency} pays / year`,
    "EARNINGS",
    "Gross pay",
    formatCents(stub.gross_cents),
    grossPayExplanation(stub),
    isEmployee ? "DEDUCTIONS" : "",
    isEmployee ? "Canada Pension Plan (CPP)" : "",
    isEmployee ? formatCents(stub.cpp_cents) : "",
    isEmployee ? deductionPurpose("cpp", stub.province) : "",
    isEmployee ? "Employment Insurance (EI)" : "",
    isEmployee ? formatCents(stub.ei_cents) : "",
    isEmployee ? deductionPurpose("ei", stub.province) : "",
    isEmployee ? "Federal income tax" : "",
    isEmployee ? formatCents(stub.fed_tax_cents) : "",
    isEmployee ? deductionPurpose("fed", stub.province) : "",
    isEmployee && stub.breakdown?.nonperiodic_tax_method === "flat_15" ? deductionPurpose("fed15", stub.province) : "",
    isEmployee && stub.breakdown?.nonperiodic_tax_cents ? `Tax on vacation pay when vacation is not taken: ${formatCents(stub.breakdown.nonperiodic_tax_cents)}` : "",
    isEmployee ? (stub.province === "ON" ? "Ontario income tax" : `Provincial income tax (${stub.province})`) : "",
    isEmployee ? deductionPurpose("prov", stub.province) : "",
    isEmployee ? "Room or board" : "",
    isEmployee ? deductionPurpose("room", stub.province) : "",
    "NET PAY",
    formatCents(stub.net_cents),
    isEmployee ? "EMPLOYER CONTRIBUTIONS (PAID BY RHOZELAND, NOT DEDUCTED FROM YOUR PAY)" : "",
    isEmployee ? "VACATION PAY SUMMARY" : "",
    "Pay period",
    "Wage rate",
    "Gross wages and how they were calculated",
    "Each deduction and its purpose",
    "Net wages",
  ];
  return lines.filter(Boolean).join("\n");
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch(logoColor);
    const blob = await res.blob();
    const raw = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    // The source logo is about 1100px. A stub only needs a small mark, or the PDF balloons.
    if (typeof document === "undefined") return raw;
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("logo"));
      el.src = raw;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");
    if (!ctx) return raw;
    ctx.drawImage(image, 0, 0, 128, 128);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export function buildPayStubPdf(opts: {
  stub: StubLike;
  person: PersonLike;
  period: PeriodLike;
  employer?: StubEmployer;
  logoDataUrl?: string | null;
}) {
  const { stub, person, period } = opts;
  const employer: StubEmployer = opts.employer ?? DEFAULT_PAYROLL_SETTINGS;
  const isEmployee = stub.worker_type === "employee";
  const doc = new jsPDF({ unit: "pt", format: "letter" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 40;
  let y = 36;

  const money = (cents: number) => formatCents(cents);
  const ytd = stub.ytd || {};

  // Header: colour logo, legal name, CRA account, statement title.
  if (opts.logoDataUrl) {
    try { doc.addImage(opts.logoDataUrl, "PNG", M, y - 8, 42, 42); } catch { /* logo is optional in tests */ }
  }
  const textX = opts.logoDataUrl ? M + 52 : M;
  doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(20);
  doc.text(employer.legal_name, textX, y + 6, { maxWidth: 320 });
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(90);
  const sameName = (employer.operating_name || "").trim().toLowerCase() === employer.legal_name.trim().toLowerCase();
  const operate = employer.operating_name && !sameName ? `Operating as ${employer.operating_name}` : "";
  const place = employer.address || "";
  doc.text([operate, place].filter(Boolean).join(" · ") || " ", textX, y + 18);
  if (isEmployee && employer.cra_payroll_account) doc.text(`CRA payroll account ${employer.cra_payroll_account}`, textX, y + 29);
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(20);
  doc.text(isEmployee ? "PAY STATEMENT" : "PAYMENT STATEMENT", W - M, y + 6, { align: "right" });
  y += 48;
  if (isImportedStub(stub)) {
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(90);
    doc.text("Carried over from QuickBooks", M, y);
    y += 12;
  }

  // Brand bar: ink with one yellow accent. No rainbow stripe.
  doc.setFillColor(35, 31, 32);
  doc.rect(M, y, W - M * 2, 5, "F");
  doc.setFillColor(250, 231, 4);
  doc.rect(M, y, 48, 5, "F");
  y += 18;

  const col = [M, M + 190, M + 370];
  const meta = (label: string, value: string, x: number, yy: number) => {
    doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(120);
    doc.text(label.toUpperCase(), x, yy);
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(20);
    doc.text(value, x, yy + 12, { maxWidth: 175 });
  };
  meta("Employee", person.name, col[0], y);
  meta("Pay period", periodRange(period), col[1], y);
  meta("Pay date", formatStubDate(period.pay_date), col[2], y);
  y += 32;
  meta("Position / status", statusLabel(stub, person), col[0], y);
  meta("Pay rate", payRateLabel(stub, person), col[1], y);
  meta("Pay frequency", FREQ_LABEL[stub.pay_frequency] || `${stub.pay_frequency} pays / year`, col[2], y);
  y += 28;

  // Bars keep 12pt of air on the left and right so labels and year-to-date figures never kiss the edge.
  const BAR_PAD = 12;
  const section = (title: string) => {
    doc.setFillColor(20, 20, 20);
    doc.rect(M, y, W - M * 2, 20, "F");
    doc.setFillColor(...YELLOW);
    doc.rect(M, y, 5, 20, "F");
    doc.setFont("helvetica", "bold"); doc.setFontSize(8); doc.setTextColor(255);
    doc.text(title.toUpperCase(), M + BAR_PAD, y + 13);
    y += 30;
  };

  const cols = { hours: W - M - 250, rate: W - M - 175, cur: W - M - 92, ytd: W - M - BAR_PAD };
  const heads = (withHours: boolean) => {
    doc.setFont("helvetica", "bold"); doc.setFontSize(7); doc.setTextColor(110);
    if (withHours) {
      doc.text("HOURS", cols.hours, y, { align: "right" });
      doc.text("RATE", cols.rate, y, { align: "right" });
    }
    doc.text("CURRENT", cols.cur, y, { align: "right" });
    doc.text("YEAR TO DATE", cols.ytd, y, { align: "right" });
    y += 12;
  };
  const row = (name: string, cur: number, ytdVal?: number | null, bold = false, hours?: number | null, rate?: number | null, note?: string) => {
    doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(9); doc.setTextColor(20);
    doc.text(name, M, y, { maxWidth: cols.hours - M - 16 });
    if (hours != null) doc.text(hours.toFixed(2), cols.hours, y, { align: "right" });
    if (rate != null) doc.text(money(rate), cols.rate, y, { align: "right" });
    doc.text(money(cur), cols.cur, y, { align: "right" });
    // Null means the year-to-date figure was never stored. Print a dash instead of this cheque's amount.
    if (ytdVal != null) doc.text(money(ytdVal), cols.ytd, y, { align: "right" });
    else if (ytdVal === null) doc.text("—", cols.ytd, y, { align: "right" });
    y += note ? 11 : 14;
    if (note) {
      doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(110);
      doc.text(note, M, y, { maxWidth: W - M * 2 });
      y += 12;
    }
  };

  const bd = stub.breakdown || {};
  const vacationYtd = ytd.vacation_cents ?? stub.vacation_cents;
  const earningsYtd = ytd.gross_cents != null ? Math.max(0, (ytd.gross_cents || 0) - (vacationYtd || 0)) : null;

  section("Earnings");
  heads(true);
  const hourly: any[] = bd.hourly_lines || [];
  if (hourly.length) {
    hourly.forEach((line) => row(line.deliverable || (line.type === "specialist" ? "Specialist hours" : "Regular pay"), line.amount_cents, hourly.length === 1 ? earningsYtd : null, false, Number(line.hours) || 0, line.rate_cents));
  } else if (stub.hourly_cents) {
    row("Regular pay", stub.hourly_cents, earningsYtd, false, hoursOf(stub) || null, null);
  }
  const flats: any[] = bd.flat_lines || [];
  if (flats.length) flats.forEach((line) => row(line.deliverable || "Flat-fee deliverable", line.amount_cents));
  else if (stub.flat_cents) row(isImportedStub(stub) ? "Commission" : "Flat-fee deliverables", stub.flat_cents);
  if (stub.revshare_cents) row("Revenue share", stub.revshare_cents);
  if (stub.vacation_cents) {
    const vacLabel = bd.vacation_only
      ? "Vacation pay"
      : stub.vacation_payout_cents
        ? "Vacation pay (paid from accrued balance)"
        : `Vacation pay (${bd.vacation_pay_pct || ""}%)`.replace(" (%)", "");
    const vacNote = bd.vacation_only
      ? "Paid as a vacation pay instalment. Shown separately from regular pay."
      : stub.vacation_payout_cents
        ? "Paid from the accrued vacation balance. Shown separately from regular pay."
        : "Paid each pay. Shown separately from regular pay.";
    row(vacLabel, stub.vacation_cents, vacationYtd, false, null, null, vacNote);
  }
  row("Gross pay", stub.gross_cents, ytd.gross_cents ?? stub.gross_cents, true);
  doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(80);
  const explain = doc.splitTextToSize(grossPayExplanation(stub), W - M * 2);
  doc.text(explain, M, y);
  y += explain.length * 10 + 8;

  // Show a remaining balance only when an accrued balance was actually recorded.
  const balanceRecorded = !!(stub.breakdown?.vacation_balance_recorded || stub.vacation_accrued_cents || (ytd.vacation_balance_recorded && ytd.vacation_balance_cents != null));
  if (isEmployee && balanceRecorded) {
    section("Vacation accrued (held until paid out)");
    heads(false);
    row("Vacation accrued this period", stub.vacation_accrued_cents || 0);
    if (ytd.vacation_balance_cents != null) row("Accrued vacation balance", ytd.vacation_balance_cents, null, true);
  }

  if (isEmployee) {
    section("Deductions");
    heads(false);
    row("Canada Pension Plan (CPP)", stub.cpp_cents, ytd.cpp_cents ?? null, false, null, null, deductionPurpose("cpp", stub.province));
    if (stub.cpp2_cents || ytd.cpp2_cents) row("Second CPP (CPP2)", stub.cpp2_cents, ytd.cpp2_cents ?? null, false, null, null, deductionPurpose("cpp2", stub.province));
    row("Employment Insurance (EI)", stub.ei_cents, ytd.ei_cents ?? null, false, null, null, deductionPurpose("ei", stub.province));
    // QuickBooks imports stored all income tax in fed_tax_cents. Print one income-tax line instead of a zero provincial row.
    if (isImportedStub(stub) && !(Number(stub.prov_tax_cents) > 0)) {
      row("Income tax", (stub.fed_tax_cents || 0) + (stub.prov_tax_cents || 0), ytd.fed_tax_cents ?? null, false, null, null, "Income tax withheld");
    } else {
      row("Federal income tax", stub.fed_tax_cents, ytd.fed_tax_cents ?? null, false, null, null, stub.breakdown?.nonperiodic_tax_method === "flat_15" ? deductionPurpose("fed15", stub.province) : deductionPurpose("fed", stub.province));
      row(stub.province === "ON" ? "Ontario income tax" : `Provincial income tax (${stub.province})`, stub.prov_tax_cents, ytd.prov_tax_cents ?? null, false, null, null, deductionPurpose("prov", stub.province));
    }
    // ESA wage statements must show any amount for room or board, even when it is zero.
    row("Room or board", 0, 0, false, null, null, deductionPurpose("room", stub.province));
    // Year-to-date deductions are the sum of the stored YTD deduction parts.
    row("Total deductions", stub.deductions_cents, deductionYtd(stub), true);
  } else {
    doc.setFont("helvetica", "italic"); doc.setFontSize(9); doc.setTextColor(90);
    doc.text("Contractor payment: $0.00 source deductions withheld. You are responsible for your own tax, CPP and HST remittances.", M, y, { maxWidth: W - M * 2 });
    y += 20;
  }

  if (stub.expense_cents) {
    section("Non-taxable reimbursements");
    heads(false);
    row("Expense reimbursement", stub.expense_cents, ytd.expense_cents ?? null);
  }

  // Net pay bar. Year-to-date sits inside the bar, not on its right edge.
  doc.setFillColor(20, 20, 20);
  doc.rect(M, y, W - M * 2, 28, "F");
  doc.setFillColor(...YELLOW);
  doc.rect(M, y, 5, 28, "F");
  doc.setTextColor(255); doc.setFont("helvetica", "bold"); doc.setFontSize(10);
  doc.text("NET PAY", M + BAR_PAD, y + 18);
  doc.setFontSize(12); doc.text(money(stub.net_cents), cols.cur, y + 18, { align: "right" });
  doc.setFontSize(9); doc.text(ytd.net_cents != null ? money(ytd.net_cents) : "—", cols.ytd, y + 18, { align: "right" });
  y += 40;

  // Payment details
  const payCols = [M, M + 190, M + 370];
  meta("Payment method", stub.paid_method || (stub.paid_at ? "Recorded" : "Not yet paid"), payCols[0], y);
  meta("Payment reference", stub.paid_reference || "None", payCols[1], y);
  meta("Deposit date", stub.paid_at ? formatStubDate(stub.paid_at) : "Not yet paid", payCols[2], y);
  y += 32;

  if (isEmployee) {
    section("Employer contributions (paid by Rhozeland, not deducted from your pay)");
    heads(false);
    row("Employer CPP", stub.employer_cpp_cents || 0, ytd.employer_cpp_cents ?? null);
    row("Employer EI (1.4 x employee EI)", stub.employer_ei_cents || 0, ytd.employer_ei_cents ?? null);
    section("Vacation pay summary");
    heads(false);
    row("Vacation pay paid this period", stub.vacation_cents || 0, vacationYtd, true);
    const opening = Number(stub.breakdown?.opening_vacation_balance_cents ?? stub.ytd?.opening_vacation_balance_cents ?? 0);
    if (opening > 0) row("Opening vacation balance carried in", opening, opening, false);
    row("Vacation accrued this period", stub.vacation_accrued_cents || 0);
    const balance = stub.ytd?.vacation_balance_cents ?? Math.max(0, opening + (stub.vacation_accrued_cents || 0) - (stub.vacation_payout_cents || 0));
    if (opening > 0 || stub.vacation_accrued_cents || stub.ytd?.vacation_balance_cents != null) {
      row("Vacation balance after this pay", balance, balance, true);
    }
  }

  // ESA footer: required wage statement items, with no sample marks.
  const footer = isEmployee
    ? `Wage statement items: pay period, wage rate, gross wages and how they were calculated, each deduction and its purpose, room or board, and net wages. Vacation pay paid each pay is shown on its own line. Deductions use the CRA T4127 payroll formulas for the ${String(period.pay_date).slice(0, 4)} tax year. Questions: indiestlc@rhozeland.com`
    : "This is a statement of payment to an independent contractor, not a statement of employment earnings.";
  doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(110);
  doc.text(doc.splitTextToSize(footer, W - M * 2), M, H - 36);

  return doc;
}

export async function downloadPayStub(args: Parameters<typeof buildPayStubPdf>[0]) {
  const logoDataUrl = args.logoDataUrl ?? await loadLogoDataUrl();
  const doc = buildPayStubPdf({ ...args, logoDataUrl });
  const safe = args.person.name.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  doc.save(`${args.stub.worker_type === "employee" ? "paystub" : "payment-statement"}-${safe}-${String(args.period.pay_date).slice(0, 10)}.pdf`);
}
