/**
 * Canadian payroll deduction calculator (CPP / CPP2 / EI / federal + provincial tax).
 *
 * Approach follows the CRA "T4127 – Payroll Deductions Formulas" simplified option:
 *  - Annualize the pay-period gross, apply tax brackets, subtract non-refundable
 *    credits (TD1 amounts + CPP/EI credits) at the lowest rate, then divide back
 *    down to the pay period.
 *  - CPP / EI use year-to-date amounts so annual maximums are respected.
 *
 * Every amount in/out is integer CENTS.
 */

export type TaxConfig = {
  cpp: {
    rate: number; rate2: number; basic_exemption: number; max_pensionable: number; max_pensionable2: number;
    /** Base CPP rate that earns the tax credit (the rest is "enhanced" and deducted from income). */
    base_rate?: number;
    /** Annual maximum employee contributions in dollars (derived from the limits when omitted). */
    max_contribution?: number; max_contribution2?: number;
  };
  ei: { rate: number; max_insurable: number; employer_multiplier: number; max_premium?: number; max_employer_premium?: number };
  federal: {
    basic_personal: number; lowest_rate: number; brackets: { up_to: number | null; rate: number }[]; canada_employment?: number;
    /** Basic personal amount phase-out for high incomes (minimum amount and income range). */
    basic_personal_min?: number; bpa_phaseout_start?: number; bpa_phaseout_end?: number;
  };
  provincial: Record<string, {
    basic_personal: number;
    lowest_rate: number;
    brackets: { up_to: number | null; rate: number }[];
    surtax?: { over: number; rate: number }[];
    /** Ontario tax reduction basic amount (dollars). Omitted → no reduction. */
    reduction_basic?: number;
    /** Ontario Health Premium on/off (defaults on for ON). */
    health_premium?: boolean;
    /** Province-specific extras are not modelled; treat results as an estimate. */
    approximate?: boolean;
  }>;
};

export type VacationPayMode = "paid_each_pay" | "accrued";

export type PayrollProfile = {
  worker_type: "employee" | "contractor" | string;
  province: string;
  pay_frequency: number;          // pay periods per year (26 = biweekly)
  td1_federal_cents: number;      // 0 → use basic personal amount
  td1_provincial_cents: number;
  cpp_exempt: boolean;
  ei_exempt: boolean;
  extra_tax_cents: number;        // additional tax requested per pay
  vacation_pay_pct: number;       // e.g. 4 → 4% of earnings
  /** "paid_each_pay": vacation % is added to every pay and taxed. "accrued": it builds a balance, taxed only when paid out. */
  vacation_pay_mode?: VacationPayMode | string;
};

export type YTD = {
  gross_cents: number;
  cpp_cents: number;
  cpp2_cents: number;
  ei_cents: number;
  pensionable_cents: number;
  /** T4127 factor B1: year-to-date non-periodic pay before this period (vacation paid when vacation is not taken). */
  b1_cents?: number;
  /** Enhanced CPP already withheld on those earlier non-periodic payments (F5BYTD). */
  f5b_ytd_cents?: number;
  /** Most recent periodic pay (factor I). Used when the current period has no regular pay. */
  last_periodic_cents?: number;
};

export const EMPTY_YTD: YTD = { gross_cents: 0, cpp_cents: 0, cpp2_cents: 0, ei_cents: 0, pensionable_cents: 0, b1_cents: 0, f5b_ytd_cents: 0, last_periodic_cents: 0 };

export const DEFAULT_PROFILE: PayrollProfile = {
  worker_type: "employee",
  province: "ON",
  pay_frequency: 26,
  td1_federal_cents: 0,
  td1_provincial_cents: 0,
  cpp_exempt: false,
  ei_exempt: false,
  extra_tax_cents: 0,
  vacation_pay_pct: 4,
  vacation_pay_mode: "paid_each_pay",
};

export type PayrollResult = {
  earnings_cents: number;      // hourly + flat + revshare
  vacation_cents: number;      // vacation pay actually PAID this period (taxable)
  vacation_accrued_cents: number; // vacation earned but held back this period (accrued mode, not taxed yet)
  gross_cents: number;         // earnings + vacation paid (taxable)
  cpp_cents: number;
  cpp2_cents: number;
  ei_cents: number;
  fed_tax_cents: number;
  prov_tax_cents: number;      // includes Ontario Health Premium
  ohp_cents: number;           // Ontario Health Premium portion of prov_tax
  deductions_cents: number;
  expense_cents: number;       // non-taxable reimbursement
  net_cents: number;
  employer_cpp_cents: number;
  employer_ei_cents: number;
  /**
   * Tax withheld on a non-periodic payment this period (T4127 factor TB).
   * Already included in fed_tax_cents + prov_tax_cents.
   * When factor A is $5,000 or less, the whole 15% combined amount is stored in fed_tax_cents.
   */
  nonperiodic_tax_cents: number;
  /** "flat_15" or "difference" when a non-periodic payment was taxed; otherwise null. */
  nonperiodic_tax_method: "flat_15" | "difference" | null;
};

const c = (dollars: number) => Math.round(dollars * 100);
const clampPos = (n: number) => (n > 0 ? Math.round(n) : 0);

/** Progressive tax on an annual amount in cents, using brackets stated in dollars. */
function bracketTax(annualCents: number, brackets: { up_to: number | null; rate: number }[]): number {
  let tax = 0;
  let lower = 0;
  for (const b of brackets) {
    const upper = b.up_to == null ? Infinity : c(b.up_to);
    if (annualCents <= lower) break;
    const slice = Math.min(annualCents, upper) - lower;
    if (slice > 0) tax += slice * b.rate;
    lower = upper;
    if (annualCents <= upper) break;
  }
  return tax;
}

/** Federal basic personal amount, reduced for high incomes (T4127 "BPAF"). All cents. */
export function federalBasicPersonal(f: TaxConfig["federal"], annualCents: number): number {
  const max = c(f.basic_personal);
  if (f.basic_personal_min == null || f.bpa_phaseout_start == null || f.bpa_phaseout_end == null) return max;
  const min = c(f.basic_personal_min), start = c(f.bpa_phaseout_start), end = c(f.bpa_phaseout_end);
  if (annualCents <= start) return max;
  if (annualCents >= end) return min;
  return Math.round(max - ((annualCents - start) * (max - min)) / (end - start));
}

export function calcPayroll(opts: {
  earnings_cents: number;
  expense_cents?: number;
  /** Accrued-vacation payout to include in this pay (accrued mode only). Taxable. */
  vacation_payout_cents?: number;
  /**
   * Vacation-pay-only instalment (for example a former employee paid $150 of
   * vacation after employment ended). Taxable, with no hours and no new accrual.
   */
  vacation_only_cents?: number;
  profile: PayrollProfile;
  ytd?: YTD;
  config: TaxConfig;
}): PayrollResult {
  const { config } = opts;
  const p = { ...DEFAULT_PROFILE, ...opts.profile };
  const ytd = { ...EMPTY_YTD, ...(opts.ytd ?? {}) };
  const expense = opts.expense_cents ?? 0;
  const vacationOnly = Math.max(0, Math.round(opts.vacation_only_cents ?? 0));
  // A vacation-only payment has no hours or other earnings in this period.
  const earnings = vacationOnly > 0 ? 0 : Math.max(0, Math.round(opts.earnings_cents));
  const freq = p.pay_frequency > 0 ? p.pay_frequency : 26;

  // Contractors: no source deductions, no vacation pay.
  if (p.worker_type !== "employee") {
    return {
      earnings_cents: earnings, vacation_cents: 0, vacation_accrued_cents: 0, gross_cents: earnings,
      cpp_cents: 0, cpp2_cents: 0, ei_cents: 0, fed_tax_cents: 0, prov_tax_cents: 0, ohp_cents: 0,
      deductions_cents: 0, expense_cents: expense, net_cents: earnings + expense,
      employer_cpp_cents: 0, employer_ei_cents: 0, nonperiodic_tax_cents: 0, nonperiodic_tax_method: null,
    };
  }

  // ---- Vacation pay -------------------------------------------------------
  const vacationEarned = Math.round((earnings * (Number(p.vacation_pay_pct) || 0)) / 100);
  const accruing = p.vacation_pay_mode === "accrued";
  // Vacation-only pays the entered instalment and does not earn a new 4% on top.
  const vacation = vacationOnly > 0
    ? vacationOnly
    : accruing ? Math.max(0, Math.round(opts.vacation_payout_cents ?? 0)) : vacationEarned;
  const vacationAccrued = vacationOnly > 0 ? 0 : accruing ? vacationEarned : 0;
  const gross = earnings + vacation;
  // T4127 factor B: vacation pay when vacation is not taken (accrued payout or vacation-only).
  // Vacation paid each period stays in factor I, because it is paid with regular remuneration.
  const periodic = vacationOnly > 0 ? 0 : earnings;
  const nonperiodic = vacationOnly > 0 ? vacationOnly : accruing ? vacation : 0;

  // ---- CPP + CPP2 (T4127 C and C2) ---------------------------------------
  const maxPens = c(config.cpp.max_pensionable);
  const maxPens2 = c(config.cpp.max_pensionable2);
  const maxCppYear = config.cpp.max_contribution != null
    ? c(config.cpp.max_contribution)
    : Math.round((maxPens - c(config.cpp.basic_exemption)) * config.cpp.rate);
  const maxCpp2Year = config.cpp.max_contribution2 != null
    ? c(config.cpp.max_contribution2)
    : Math.round((maxPens2 - maxPens) * config.cpp.rate2);
  let cpp = 0, cpp2 = 0;
  if (!p.cpp_exempt) {
    // CRA drops (does not round) the third decimal of the per-period exemption: $3,500 / 26 = $134.61.
    // A non-periodic payment with no regular pay this period does not get that exemption.
    const skipExemption = nonperiodic > 0 && periodic === 0;
    const exemptionPerPeriod = skipExemption ? 0 : Math.floor(c(config.cpp.basic_exemption) / freq);
    cpp = Math.min(clampPos((gross - exemptionPerPeriod) * config.cpp.rate), Math.max(0, maxCppYear - ytd.cpp_cents));

    const tier2Start = Math.max(ytd.pensionable_cents, maxPens);
    const tier2End = Math.min(ytd.pensionable_cents + gross, maxPens2);
    cpp2 = Math.min(clampPos(Math.max(0, tier2End - tier2Start) * config.cpp.rate2), Math.max(0, maxCpp2Year - ytd.cpp2_cents));
  }

  // ---- EI ---------------------------------------------------------------
  const maxEiYear = config.ei.max_premium != null ? c(config.ei.max_premium) : Math.round(c(config.ei.max_insurable) * config.ei.rate);
  let ei = 0;
  if (!p.ei_exempt) ei = Math.min(clampPos(gross * config.ei.rate), Math.max(0, maxEiYear - ytd.ei_cents));
  let employerEi = Math.round(ei * config.ei.employer_multiplier);
  if (config.ei.max_employer_premium != null) {
    const paid = Math.round(ytd.ei_cents * config.ei.employer_multiplier);
    employerEi = Math.min(employerEi, Math.max(0, c(config.ei.max_employer_premium) - paid));
  }

  // ---- Income tax (CRA T4127 Option 1, annualized) --------------------
  // F5: enhanced CPP (the part above the base rate) and all CPP2 are deducted
  // from income; only base CPP earns the K2 credit.
  const baseRate = config.cpp.base_rate ?? 0.0495;
  const baseShare = config.cpp.rate > 0 ? Math.min(1, baseRate / config.cpp.rate) : 1;
  const enhancedCpp = cpp * (1 - baseShare) + cpp2;
  const pensionable = periodic + nonperiodic;
  const f5b = pensionable > 0 ? enhancedCpp * (nonperiodic / pensionable) : 0;
  const f5a = enhancedCpp - f5b;
  const b1 = Math.max(0, ytd.b1_cents ?? 0);
  const f5bYtd = Math.max(0, ytd.f5b_ytd_cents ?? 0);

  const maxBaseCpp = maxCppYear * baseShare;
  const cppMaxed = !p.cpp_exempt && ytd.cpp_cents + cpp >= maxCppYear;
  const eiMaxed = !p.ei_exempt && ytd.ei_cents + ei >= maxEiYear;
  const prov = config.provincial[p.province] ?? config.provincial.ON;

  // Periodic tax uses factor I only. Vacation paid each period is part of I.
  const periodicGross = nonperiodic > 0 ? periodic : gross;
  const periodicEi = periodicGross > 0 && gross > 0 ? Math.round(ei * (periodicGross / gross)) : (nonperiodic > 0 ? 0 : ei);
  const periodicCpp = periodicGross > 0 && gross > 0 ? Math.round(cpp * (periodicGross / gross)) : (nonperiodic > 0 ? 0 : cpp);
  const annualPeriodic = Math.max(0, (periodicGross - (nonperiodic > 0 ? f5a : enhancedCpp)) * freq);
  const annualBaseCppPeriodic = cppMaxed ? maxBaseCpp : Math.min(maxBaseCpp, periodicCpp * baseShare * freq);
  const annualEiPeriodic = eiMaxed ? maxEiYear : Math.min(maxEiYear, periodicEi * freq);
  const periodicTax = periodicGross > 0
    ? annualTaxOn(annualPeriodic, annualBaseCppPeriodic, annualEiPeriodic, p, config, prov, freq)
    : { fed: 0, prov: 0, ohp: 0 };

  let fedTax = periodicTax.fed + Math.round(p.extra_tax_cents || 0);
  let provTax = periodicTax.prov;
  let ohp = periodicTax.ohp;
  let nonperiodicTax = 0;
  let nonperiodicMethod: "flat_15" | "difference" | null = null;

  if (nonperiodic > 0) {
    // If there is no regular pay this period, T4127 says use the most recent I.
    const incomeForA = periodic > 0 ? periodic : Math.max(0, ytd.last_periodic_cents ?? 0);
    const aWith = Math.max(0, (incomeForA - f5a) * freq) + Math.max(0, nonperiodic - f5b) + Math.max(0, b1 - f5bYtd);
    if (aWith <= 500_000) {
      // Factor A is $5,000 or less: withhold 15% of the non-periodic payment (outside Quebec).
      // The 15% is a combined federal and provincial amount, stored in fed_tax_cents.
      nonperiodicTax = Math.round(nonperiodic * 0.15);
      nonperiodicMethod = "flat_15";
      fedTax += nonperiodicTax;
    } else {
      const aWithout = Math.max(0, (incomeForA - f5a) * freq) + Math.max(0, b1 - f5bYtd);
      // Step 1 credits include CPP/EI on the current non-periodic payment; step 2 does not.
      const bonusCppBase = pensionable > 0 ? cpp * baseShare * (nonperiodic / pensionable) : 0;
      const bonusEi = gross > 0 ? ei * (nonperiodic / gross) : 0;
      const taxWith = annualTaxOn(aWith, Math.min(maxBaseCpp, annualBaseCppPeriodic + bonusCppBase), Math.min(maxEiYear, annualEiPeriodic + bonusEi), p, config, prov, 1);
      const taxWithout = annualTaxOn(aWithout, annualBaseCppPeriodic, annualEiPeriodic, p, config, prov, 1);
      const fedDiff = Math.max(0, taxWith.fed - taxWithout.fed);
      const provDiff = Math.max(0, taxWith.prov - taxWithout.prov);
      nonperiodicTax = fedDiff + provDiff;
      nonperiodicMethod = "difference";
      fedTax += fedDiff;
      provTax += provDiff;
      ohp += Math.max(0, taxWith.ohp - taxWithout.ohp);
    }
  }

  const deductions = cpp + cpp2 + ei + fedTax + provTax;
  const net = gross - deductions + expense;

  return {
    earnings_cents: earnings,
    vacation_cents: vacation,
    vacation_accrued_cents: vacationAccrued,
    gross_cents: gross,
    cpp_cents: cpp,
    cpp2_cents: cpp2,
    ei_cents: ei,
    fed_tax_cents: fedTax,
    prov_tax_cents: provTax,
    ohp_cents: ohp,
    deductions_cents: deductions,
    expense_cents: expense,
    net_cents: net,
    employer_cpp_cents: cpp + cpp2,
    employer_ei_cents: employerEi,
    nonperiodic_tax_cents: nonperiodicTax,
    nonperiodic_tax_method: nonperiodicMethod,
  };
}

/** Annual federal + provincial tax for a given factor A, then optionally divided by pay periods. */
function annualTaxOn(
  annual: number,
  annualBaseCpp: number,
  annualEi: number,
  p: PayrollProfile,
  config: TaxConfig,
  prov: TaxConfig["provincial"][string],
  freq: number,
): { fed: number; prov: number; ohp: number } {
  const fedClaim = p.td1_federal_cents > 0 ? p.td1_federal_cents : federalBasicPersonal(config.federal, annual);
  const cea = Math.min(annual, c(config.federal.canada_employment ?? 0));
  const fedCredits = (fedClaim + annualBaseCpp + annualEi + cea) * config.federal.lowest_rate;
  const fedAnnual = Math.max(0, bracketTax(annual, config.federal.brackets) - fedCredits);

  const provClaim = p.td1_provincial_cents > 0 ? p.td1_provincial_cents : c(prov.basic_personal);
  const provCredits = (provClaim + annualBaseCpp + annualEi) * prov.lowest_rate;
  let provAnnual = Math.max(0, bracketTax(annual, prov.brackets) - provCredits);

  if (prov.surtax?.length) {
    let surtax = 0;
    for (const s of prov.surtax) {
      const over = c(s.over);
      if (provAnnual > over) surtax += (provAnnual - over) * s.rate;
    }
    provAnnual += surtax;
  }
  if (prov.reduction_basic) {
    const reduction = Math.max(0, Math.min(provAnnual, 2 * c(prov.reduction_basic) - provAnnual));
    provAnnual -= reduction;
  }
  const ohpAnnual = p.province === "ON" && prov.health_premium !== false ? ontarioHealthPremium(annual) : 0;
  return {
    fed: Math.round(fedAnnual / freq),
    prov: Math.round(provAnnual / freq) + Math.round(ohpAnnual / freq),
    ohp: Math.round(ohpAnnual / freq),
  };
}

/** Ontario Health Premium on annual taxable income (cents in, cents out). */
export function ontarioHealthPremium(annualCents: number): number {
  const a = annualCents / 100;
  const step = (base: number, from: number, rate: number, cap: number) => Math.min(cap, base + rate * (a - from));
  let d = 0;
  if (a <= 20000) d = 0;
  else if (a <= 36000) d = step(0, 20000, 0.06, 300);
  else if (a <= 48000) d = step(300, 36000, 0.06, 450);
  else if (a <= 72000) d = step(450, 48000, 0.25, 600);
  else if (a <= 200000) d = step(600, 72000, 0.25, 750);
  else d = step(750, 200000, 0.25, 900);
  return Math.round(d * 100);
}

export const PROVINCES = [
  { code: "ON", name: "Ontario" },
  { code: "BC", name: "British Columbia" },
  { code: "AB", name: "Alberta" },
  { code: "QC", name: "Quebec" },
];

export const PAY_FREQUENCIES = [
  { value: 52, label: "Weekly (52)" },
  { value: 26, label: "Biweekly (26)" },
  { value: 24, label: "Semi-monthly (24)" },
  { value: 12, label: "Monthly (12)" },
];

export const VACATION_PAY_MODES = [
  { value: "paid_each_pay", label: "Paid on every pay" },
  { value: "accrued", label: "Accrued (paid out later)" },
];
