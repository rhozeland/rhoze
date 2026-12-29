import { describe, it, expect } from "vitest";
import { calcPayroll, ontarioHealthPremium, federalBasicPersonal, DEFAULT_PROFILE, EMPTY_YTD, type PayrollProfile } from "../payroll";
import { TAX_YEARS, resolveTaxConfig, isProvinceSupported } from "../taxYears";

/**
 * 2026 payroll, CRA T4127 122nd edition (effective January 1, 2026).
 * CPP / CPP2 / EI are asserted to the cent. Income tax expectations were worked
 * out independently from the T4127 Option 1 formulas (not taken from CRA PDOC)
 * and are checked within 2 cents per pay.
 */
const config = TAX_YEARS[2026];
const ON: PayrollProfile = { ...DEFAULT_PROFILE, province: "ON", vacation_pay_pct: 0 };
const run = (dollars: number, profile: PayrollProfile = ON, ytd = EMPTY_YTD, extra: { vacation_payout_cents?: number } = {}) =>
  calcPayroll({ earnings_cents: Math.round(dollars * 100), profile, ytd, config, ...extra });
const near = (actual: number, expected: number, tol = 2) => expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol);

describe("2026 tax tables", () => {
  it("hold the official CRA 2026 constants", () => {
    expect(config.federal.lowest_rate).toBe(0.14);
    expect(config.federal.brackets.map((b) => b.up_to)).toEqual([58523, 117045, 181440, 258482, null]);
    expect(config.federal.basic_personal).toBe(16452);
    expect(config.federal.canada_employment).toBe(1501);
    expect(config.cpp).toMatchObject({ max_pensionable: 74600, max_pensionable2: 85000, basic_exemption: 3500, rate: 0.0595, rate2: 0.04, max_contribution: 4230.45, max_contribution2: 416 });
    expect(config.ei).toMatchObject({ max_insurable: 68900, rate: 0.0163, max_premium: 1123.07, max_employer_premium: 1572.3 });
    expect(config.provincial.ON.basic_personal).toBe(12989);
    expect(config.provincial.ON.brackets.map((b) => b.up_to)).toEqual([53891, 107785, 150000, 220000, null]);
    expect(config.provincial.ON.surtax).toEqual([{ over: 5818, rate: 0.2 }, { over: 7446, rate: 0.36 }]);
    expect(config.provincial.ON.reduction_basic).toBe(300);
  });
  it("derives the same annual maximums from the limits and rates", () => {
    expect(Math.round((74600 - 3500) * 0.0595 * 100)).toBe(423045);
    expect(Math.round((85000 - 74600) * 0.04 * 100)).toBe(41600);
    expect(Math.round(68900 * 0.0163 * 100)).toBe(112307);
  });
  it("prefers the code tables over a database row for the same year", () => {
    const stale = { ...config, ei: { ...config.ei, max_insurable: 68500 } };
    expect(resolveTaxConfig(2026, stale)?.ei.max_insurable).toBe(68900);
    expect(resolveTaxConfig(2031, stale)?.ei.max_insurable).toBe(68500);
    expect(resolveTaxConfig(2031, null)).toBeNull();
  });
  it("does not support Quebec payroll", () => {
    expect(isProvinceSupported("QC")).toBe(false);
    expect(isProvinceSupported("ON")).toBe(true);
    expect(config.provincial.QC).toBeUndefined();
  });
});

describe("Ontario Health Premium", () => {
  it("is zero up to $20,000", () => expect(ontarioHealthPremium(2_000_000)).toBe(0));
  it("is 6% over $20,000 below the $300 cap", () => expect(ontarioHealthPremium(2_200_000)).toBe(12_000));
  it("caps at $750 between $72,600 and $200,000", () => expect(ontarioHealthPremium(10_000_000)).toBe(75_000));
  it("caps at $900 above $200,600", () => expect(ontarioHealthPremium(30_000_000)).toBe(90_000));
});

describe("Ontario employee, 2026", () => {
  it("biweekly $2,000", () => {
    const r = run(2000);
    expect(r.cpp_cents).toBe(11_099);   // (2000 − 134.61) × 5.95%
    expect(r.cpp2_cents).toBe(0);
    expect(r.ei_cents).toBe(3_260);     // 2000 × 1.63%
    expect(r.employer_ei_cents).toBe(4_564);
    expect(r.employer_cpp_cents).toBe(11_099);
    near(r.fed_tax_cents, 16_323);
    near(r.prov_tax_cents, 9_160);      // includes $23.08 Ontario Health Premium
    expect(r.ohp_cents).toBe(2_308);
    near(r.net_cents, 160_158, 4);
  });
  it("biweekly $1,200", () => {
    const r = run(1200);
    expect(r.cpp_cents).toBe(6_339);
    expect(r.ei_cents).toBe(1_956);
    near(r.fed_tax_cents, 5_972);
    near(r.prov_tax_cents, 4_272);
    near(r.net_cents, 101_461, 4);
  });
  it("semi-monthly $2,500", () => {
    const r = run(2500, { ...ON, pay_frequency: 24 });
    expect(r.cpp_cents).toBe(14_007);   // (2500 − 145.83) × 5.95%
    expect(r.ei_cents).toBe(4_075);
    near(r.fed_tax_cents, 22_243);
    near(r.prov_tax_cents, 12_426);
    near(r.net_cents, 197_249, 4);
  });
  it("applies the Ontario tax reduction on low income", () => {
    // $700 biweekly: basic Ontario tax (~$213 a year) is under $300, so the reduction removes all of it.
    expect(run(700).prov_tax_cents).toBe(0);
    // $800 biweekly: basic tax ~$325 a year, reduction 600 − 325 leaves ~$50 a year ($1.95 a pay) plus $1.45 health premium.
    const r = run(800);
    near(r.prov_tax_cents - r.ohp_cents, 195);
    expect(r.ohp_cents).toBe(145);
    near(r.fed_tax_cents, 796);
  });
  it("net pay equals gross minus every deduction", () => {
    const r = run(3000);
    expect(r.net_cents).toBe(r.gross_cents - r.cpp_cents - r.cpp2_cents - r.ei_cents - r.fed_tax_cents - r.prov_tax_cents);
  });
});

describe("annual maximums", () => {
  it("a $10,000 biweekly earner hits the CPP cap and starts CPP2 when crossing the YMPE", () => {
    // After 7 pays: $70,000 pensionable, CPP 7 × $586.99, EI already maxed.
    const r = run(10_000, ON, { gross_cents: 7_000_000, pensionable_cents: 7_000_000, cpp_cents: 410_893, cpp2_cents: 0, ei_cents: 112_307 });
    expect(r.cpp_cents).toBe(12_152);   // 4,230.45 − 4,108.93
    expect(r.cpp2_cents).toBe(21_600);  // (80,000 − 74,600) × 4%
    expect(r.ei_cents).toBe(0);
    expect(r.employer_ei_cents).toBe(0);
    near(r.fed_tax_cents, 211_473);
    near(r.prov_tax_cents, 135_321);
  });
  it("stops CPP2 at $416.00 once past the YAMPE", () => {
    const r = run(10_000, ON, { gross_cents: 8_000_000, pensionable_cents: 8_000_000, cpp_cents: 423_045, cpp2_cents: 21_600, ei_cents: 112_307 });
    expect(r.cpp_cents).toBe(0);
    expect(r.cpp2_cents).toBe(20_000);  // 416.00 − 216.00
    near(r.fed_tax_cents, 212_540);
    near(r.prov_tax_cents, 136_068);
  });
  it("total CPP, CPP2 and EI over a year never exceed the 2026 maximums", () => {
    let ytd = { ...EMPTY_YTD }; let employerEi = 0;
    for (let i = 0; i < 26; i++) {
      const r = run(10_000, ON, ytd);
      employerEi += r.employer_ei_cents;
      ytd = { gross_cents: ytd.gross_cents + r.gross_cents, pensionable_cents: ytd.pensionable_cents + r.gross_cents, cpp_cents: ytd.cpp_cents + r.cpp_cents, cpp2_cents: ytd.cpp2_cents + r.cpp2_cents, ei_cents: ytd.ei_cents + r.ei_cents };
    }
    expect(ytd.cpp_cents).toBe(423_045);
    expect(ytd.cpp2_cents).toBe(41_600);
    expect(ytd.ei_cents).toBe(112_307);
    expect(employerEi).toBe(157_230);
  });
  it("EI stops at the $1,123.07 annual maximum", () => {
    const r = run(4000, ON, { ...EMPTY_YTD, ei_cents: 110_000 });
    expect(r.ei_cents).toBe(2_307);     // not 4000 × 1.63% = 65.20
    expect(r.employer_ei_cents).toBe(3_230);
    expect(run(4000, ON, { ...EMPTY_YTD, ei_cents: 112_307 }).ei_cents).toBe(0);
  });
  it("reduces the federal basic personal amount for high incomes", () => {
    expect(federalBasicPersonal(config.federal, 18_144_000)).toBe(1_645_200);
    expect(federalBasicPersonal(config.federal, 25_848_200)).toBe(1_482_900);
    expect(federalBasicPersonal(config.federal, 21_996_100)).toBe(1_564_050);
  });
});

describe("contractors", () => {
  it("have $0 deductions, no vacation pay and no employer cost", () => {
    const r = run(2000, { ...ON, worker_type: "contractor", vacation_pay_pct: 4 });
    expect(r).toMatchObject({ gross_cents: 200_000, net_cents: 200_000, deductions_cents: 0, cpp_cents: 0, cpp2_cents: 0, ei_cents: 0, fed_tax_cents: 0, prov_tax_cents: 0, vacation_cents: 0, vacation_accrued_cents: 0, employer_cpp_cents: 0, employer_ei_cents: 0 });
  });
});

describe("vacation pay", () => {
  it("paid each pay: 4% is added to gross and taxed", () => {
    const r = run(2000, { ...ON, vacation_pay_pct: 4, vacation_pay_mode: "paid_each_pay" });
    expect(r.vacation_cents).toBe(8_000);
    expect(r.vacation_accrued_cents).toBe(0);
    expect(r.gross_cents).toBe(208_000);
    expect(r.ei_cents).toBe(3_390);     // 2080 × 1.63%
  });
  it("accrued: 4% builds a balance and is not paid or taxed", () => {
    const r = run(2000, { ...ON, vacation_pay_pct: 4, vacation_pay_mode: "accrued" });
    expect(r.vacation_cents).toBe(0);
    expect(r.vacation_accrued_cents).toBe(8_000);
    expect(r.gross_cents).toBe(200_000);
    expect(r.ei_cents).toBe(3_260);
    expect(r.net_cents).toBe(run(2000).net_cents);
  });
  it("accrued: a payout is added to gross and taxed", () => {
    const r = run(2000, { ...ON, vacation_pay_pct: 4, vacation_pay_mode: "accrued" }, EMPTY_YTD, { vacation_payout_cents: 50_000 });
    expect(r.vacation_cents).toBe(50_000);
    expect(r.gross_cents).toBe(250_000);
    expect(r.ei_cents).toBe(4_075);     // 2500 × 1.63%
    expect(r.vacation_accrued_cents).toBe(8_000);
  });
});

/**
 * 2027 payroll, CRA T4127 124th edition (effective January 1, 2027).
 * CPP / CPP2 / EI are asserted to the cent. Income tax is checked within 2 cents.
 */
const config2027 = TAX_YEARS[2027];
const run2027 = (dollars: number, profile: PayrollProfile = ON, ytd = EMPTY_YTD, extra: { vacation_payout_cents?: number; vacation_only_cents?: number } = {}) =>
  calcPayroll({ earnings_cents: Math.round(dollars * 100), profile, ytd, config: config2027, ...extra });

describe("2027 tax tables", () => {
  it("hold the official CRA 2027 constants from T4127 124th edition", () => {
    expect(config2027.federal.lowest_rate).toBe(0.14);
    expect(config2027.federal.brackets.map((b) => b.up_to)).toEqual([60044, 120088, 186157, 265203, null]);
    expect(config2027.federal.basic_personal).toBe(16879);
    expect(config2027.federal.basic_personal_min).toBe(15214);
    expect(config2027.federal.canada_employment).toBe(1540);
    expect(config2027.cpp).toMatchObject({ max_pensionable: 76700, max_pensionable2: 87400, basic_exemption: 3500, rate: 0.0575, base_rate: 0.0475, rate2: 0.04, max_contribution: 4209, max_contribution2: 428 });
    expect(config2027.ei).toMatchObject({ max_insurable: 70800, rate: 0.0164, max_premium: 1161.12, max_employer_premium: 1625.57 });
    expect(config2027.provincial.ON.basic_personal).toBe(13261);
    expect(config2027.provincial.ON.brackets.map((b) => b.up_to)).toEqual([55023, 110049, 150000, 220000, null]);
    expect(config2027.provincial.ON.surtax).toEqual([{ over: 5940, rate: 0.2 }, { over: 7603, rate: 0.36 }]);
    expect(config2027.provincial.ON.reduction_basic).toBe(306);
  });
  it("keeps the 2026 tables unchanged", () => {
    expect(TAX_YEARS[2026].cpp.rate).toBe(0.0595);
    expect(TAX_YEARS[2026].ei.max_insurable).toBe(68900);
    expect(TAX_YEARS[2026].federal.basic_personal).toBe(16452);
  });
  it("derives the same 2027 annual maximums from the limits and rates", () => {
    expect(Math.round((76700 - 3500) * 0.0575 * 100)).toBe(420900);
    expect(Math.round((87400 - 76700) * 0.04 * 100)).toBe(42800);
    expect(Math.round(70800 * 0.0164 * 100)).toBe(116112);
  });
  it("prefers the 2027 code tables over a database row", () => {
    const stale = { ...config2027, ei: { ...config2027.ei, max_insurable: 68900 } };
    expect(resolveTaxConfig(2027, stale)?.ei.max_insurable).toBe(70800);
    expect(resolveTaxConfig(2027, stale)?.cpp.rate).toBe(0.0575);
  });
});

describe("Ontario employee, 2027", () => {
  it("matches the sample 30 hours at $21 plus 4% vacation pay", () => {
    const r = calcPayroll({
      earnings_cents: 63_000,
      profile: { ...ON, vacation_pay_pct: 4, vacation_pay_mode: "paid_each_pay" },
      ytd: EMPTY_YTD,
      config: config2027,
    });
    expect(r.vacation_cents).toBe(2_520);
    expect(r.gross_cents).toBe(65_520);
    expect(r.cpp_cents).toBe(2_993);    // (655.20 − 134.61) × 5.75%
    expect(r.ei_cents).toBe(1_075);     // 655.20 × 1.64%
    expect(r.fed_tax_cents).toBe(0);
    expect(r.prov_tax_cents).toBe(0);
    expect(r.employer_cpp_cents).toBe(2_993);
    expect(r.employer_ei_cents).toBe(1_505);
    expect(r.net_cents).toBe(61_452);
  });
  it("biweekly $2,000", () => {
    const r = run2027(2000);
    expect(r.cpp_cents).toBe(10_726);   // (2000 − 134.61) × 5.75%
    expect(r.cpp2_cents).toBe(0);
    expect(r.ei_cents).toBe(3_280);     // 2000 × 1.64%
    expect(r.employer_ei_cents).toBe(4_592);
    expect(r.employer_cpp_cents).toBe(10_726);
    near(r.fed_tax_cents, 16_121);
    near(r.prov_tax_cents, 9_125);
    expect(r.ohp_cents).toBe(2_308);
    near(r.net_cents, 160_748, 4);
  });
  it("biweekly $1,200", () => {
    const r = run2027(1200);
    expect(r.cpp_cents).toBe(6_126);
    expect(r.ei_cents).toBe(1_968);
    near(r.fed_tax_cents, 5_749);
    near(r.prov_tax_cents, 4_230);
    near(r.net_cents, 101_927, 4);
  });
  it("a $10,000 biweekly earner hits the 2027 CPP cap and starts CPP2", () => {
    const ytd = { gross_cents: 7_000_000, pensionable_cents: 7_000_000, cpp_cents: 397_082, cpp2_cents: 0, ei_cents: 114_800 };
    const r = run2027(10_000, ON, ytd);
    expect(r.cpp_cents).toBe(23_818);   // 4,209.00 − 3,970.82
    expect(r.cpp2_cents).toBe(13_200);  // (80,000 − 76,700) × 4%
    expect(r.ei_cents).toBe(1_312);     // 1,161.12 − 1,148.00
  });
  it("total CPP, CPP2 and EI over a 2027 year never exceed the maximums", () => {
    let ytd = { ...EMPTY_YTD }; let employerEi = 0;
    for (let i = 0; i < 26; i++) {
      const r = run2027(10_000, ON, ytd);
      employerEi += r.employer_ei_cents;
      ytd = { gross_cents: ytd.gross_cents + r.gross_cents, pensionable_cents: ytd.pensionable_cents + r.gross_cents, cpp_cents: ytd.cpp_cents + r.cpp_cents, cpp2_cents: ytd.cpp2_cents + r.cpp2_cents, ei_cents: ytd.ei_cents + r.ei_cents };
    }
    expect(ytd.cpp_cents).toBe(420_900);
    expect(ytd.cpp2_cents).toBe(42_800);
    expect(ytd.ei_cents).toBe(116_112);
    expect(employerEi).toBe(162_557);
  });
  it("reduces the 2027 federal basic personal amount for high incomes", () => {
    expect(federalBasicPersonal(config2027.federal, 18_615_700)).toBe(1_687_900);
    expect(federalBasicPersonal(config2027.federal, 26_520_300)).toBe(1_521_400);
  });
});

describe("vacation-pay-only payment", () => {
  it("taxes a $150 instalment as a T4127 non-periodic payment", () => {
    const r = calcPayroll({
      earnings_cents: 0,
      vacation_only_cents: 15_000,
      profile: { ...ON, pay_frequency: 12, vacation_pay_pct: 4, vacation_pay_mode: "accrued" },
      ytd: EMPTY_YTD,
      config: config2027,
    });
    expect(r.earnings_cents).toBe(0);
    expect(r.vacation_cents).toBe(15_000);
    expect(r.vacation_accrued_cents).toBe(0);
    expect(r.gross_cents).toBe(15_000);
    expect(r.cpp_cents).toBe(863);      // 150 × 5.75%, no pay-period exemption
    expect(r.ei_cents).toBe(246);       // 150 × 1.64%
    expect(r.nonperiodic_tax_method).toBe("flat_15");
    expect(r.nonperiodic_tax_cents).toBe(2_250); // 15% of $150, stored in federal tax
    expect(r.fed_tax_cents).toBe(2_250);
    expect(r.prov_tax_cents).toBe(0);
    expect(r.net_cents).toBe(11_641);
  });
  it("uses the difference-in-annual-tax method when factor A is over $5,000", () => {
    const r = calcPayroll({
      earnings_cents: 0,
      vacation_only_cents: 1_000_000,
      profile: { ...ON, vacation_pay_pct: 0 },
      ytd: EMPTY_YTD,
      config: config2027,
    });
    expect(r.cpp_cents).toBe(57_500);   // 10,000 × 5.75%
    expect(r.nonperiodic_tax_method).toBe("difference");
    expect(r.nonperiodic_tax_cents).not.toBe(150_000); // not the flat 15%
  });
  it("taxes an accrued vacation payout beside regular pay as non-periodic", () => {
    const withPayout = calcPayroll({
      earnings_cents: 200_000,
      vacation_payout_cents: 50_000,
      profile: { ...ON, vacation_pay_pct: 4, vacation_pay_mode: "accrued" },
      ytd: EMPTY_YTD,
      config: config2027,
    });
    const regular = run2027(2000, { ...ON, vacation_pay_pct: 4, vacation_pay_mode: "accrued" });
    expect(withPayout.gross_cents).toBe(250_000);
    expect(withPayout.ei_cents).toBe(4_100); // EI still uses total gross
    expect(withPayout.cpp_cents).toBe(13_601); // exemption still applies because regular pay is included
    expect(withPayout.nonperiodic_tax_method).toBe("difference");
    expect(withPayout.fed_tax_cents + withPayout.prov_tax_cents).toBeGreaterThan(regular.fed_tax_cents + regular.prov_tax_cents);
  });
  it("keeps vacation paid each period on the regular periodic method", () => {
    const r = calcPayroll({
      earnings_cents: 63_000,
      profile: { ...ON, vacation_pay_pct: 4, vacation_pay_mode: "paid_each_pay" },
      ytd: EMPTY_YTD,
      config: config2027,
    });
    expect(r.nonperiodic_tax_method).toBeNull();
    expect(r.cpp_cents).toBe(2_993);
    expect(r.net_cents).toBe(61_452);
  });
});
