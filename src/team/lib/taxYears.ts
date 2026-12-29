/**
 * Year-keyed payroll tax tables: the source of truth for deductions.
 *
 * To support a new year, add a key (e.g. 2027) with that year's CRA values.
 * Years listed here always win over the `payroll_tax_years` database row; the
 * database is only a fallback for years that are not in code.
 *
 * 2026 values: CRA T4127 Payroll Deductions Formulas, 122nd edition
 * (effective January 1, 2026), Chapter 8. Dollar amounts, not cents.
 * 2027 values: CRA T4127 Payroll Deductions Formulas, 124th edition
 * (effective January 1, 2027), Chapter 8. Dollar amounts, not cents.
 */
import type { TaxConfig } from "./payroll";

export const TAX_YEARS: Record<number, TaxConfig> = {
  2026: {
    cpp: {
      rate: 0.0595, base_rate: 0.0495, rate2: 0.04,
      basic_exemption: 3500, max_pensionable: 74600, max_pensionable2: 85000,
      max_contribution: 4230.45, max_contribution2: 416.0,
    },
    ei: { rate: 0.0163, max_insurable: 68900, employer_multiplier: 1.4, max_premium: 1123.07, max_employer_premium: 1572.3 },
    federal: {
      basic_personal: 16452, basic_personal_min: 14829, bpa_phaseout_start: 181440, bpa_phaseout_end: 258482,
      canada_employment: 1501, lowest_rate: 0.14,
      brackets: [
        { up_to: 58523, rate: 0.14 }, { up_to: 117045, rate: 0.205 }, { up_to: 181440, rate: 0.26 },
        { up_to: 258482, rate: 0.29 }, { up_to: null, rate: 0.33 },
      ],
    },
    provincial: {
      ON: {
        basic_personal: 12989, lowest_rate: 0.0505,
        brackets: [
          { up_to: 53891, rate: 0.0505 }, { up_to: 107785, rate: 0.0915 }, { up_to: 150000, rate: 0.1116 },
          { up_to: 220000, rate: 0.1216 }, { up_to: null, rate: 0.1316 },
        ],
        surtax: [{ over: 5818, rate: 0.2 }, { over: 7446, rate: 0.36 }],
        reduction_basic: 300,
        health_premium: true,
      },
      // Alberta and BC: thresholds and basic amounts are the 2026 CRA values, but the
      // province-specific extras (Alberta supplemental credit K5P, BC tax reduction)
      // are not modelled, so results are flagged approximate.
      AB: {
        basic_personal: 22769, lowest_rate: 0.08, approximate: true,
        brackets: [
          { up_to: 61200, rate: 0.08 }, { up_to: 154259, rate: 0.1 }, { up_to: 185111, rate: 0.12 },
          { up_to: 246813, rate: 0.13 }, { up_to: 370220, rate: 0.14 }, { up_to: null, rate: 0.15 },
        ],
      },
      BC: {
        // Lowest rate 6.14% is the prorated rate CRA's July 1, 2026 edition (123rd) applies for
        // the rest of 2026 (the January edition used 5.06%; the full-year rate is 5.60%).
        basic_personal: 13216, lowest_rate: 0.0614, approximate: true,
        brackets: [
          { up_to: 50363, rate: 0.0614 }, { up_to: 100728, rate: 0.077 }, { up_to: 115648, rate: 0.105 },
          { up_to: 140430, rate: 0.1229 }, { up_to: 190405, rate: 0.147 }, { up_to: 265545, rate: 0.168 },
          { up_to: null, rate: 0.205 },
        ],
      },
    },
  },
  // 2027: T4127 124th edition. CPP base rate drops from 4.95% to 4.75%, so the
  // combined employee rate is 5.75% (4.75% base + 1.00% first additional).
  2027: {
    cpp: {
      rate: 0.0575, base_rate: 0.0475, rate2: 0.04,
      basic_exemption: 3500, max_pensionable: 76700, max_pensionable2: 87400,
      max_contribution: 4209.00, max_contribution2: 428.0,
    },
    ei: { rate: 0.0164, max_insurable: 70800, employer_multiplier: 1.4, max_premium: 1161.12, max_employer_premium: 1625.57 },
    federal: {
      basic_personal: 16879, basic_personal_min: 15214, bpa_phaseout_start: 186157, bpa_phaseout_end: 265203,
      canada_employment: 1540, lowest_rate: 0.14,
      brackets: [
        { up_to: 60044, rate: 0.14 }, { up_to: 120088, rate: 0.205 }, { up_to: 186157, rate: 0.26 },
        { up_to: 265203, rate: 0.29 }, { up_to: null, rate: 0.33 },
      ],
    },
    provincial: {
      ON: {
        basic_personal: 13261, lowest_rate: 0.0505,
        brackets: [
          { up_to: 55023, rate: 0.0505 }, { up_to: 110049, rate: 0.0915 }, { up_to: 150000, rate: 0.1116 },
          { up_to: 220000, rate: 0.1216 }, { up_to: null, rate: 0.1316 },
        ],
        surtax: [{ over: 5940, rate: 0.2 }, { over: 7603, rate: 0.36 }],
        reduction_basic: 306,
        health_premium: true,
      },
      // Alberta and BC: thresholds and basic amounts are the 2027 CRA values, but the
      // province-specific extras (Alberta supplemental credit K5P, BC tax reduction)
      // are not modelled, so results are flagged approximate.
      AB: {
        basic_personal: 23225, lowest_rate: 0.08, approximate: true,
        brackets: [
          { up_to: 62424, rate: 0.08 }, { up_to: 157344, rate: 0.1 }, { up_to: 188813, rate: 0.12 },
          { up_to: 251750, rate: 0.13 }, { up_to: 377625, rate: 0.14 }, { up_to: null, rate: 0.15 },
        ],
      },
      BC: {
        // BC paused indexation for 2027, so brackets and the basic amount stay at 2026 levels.
        // The full-year lowest rate is 5.60% (the July 2026 prorated 6.14% does not carry forward).
        basic_personal: 13216, lowest_rate: 0.056, approximate: true,
        brackets: [
          { up_to: 50363, rate: 0.056 }, { up_to: 100728, rate: 0.077 }, { up_to: 115648, rate: 0.105 },
          { up_to: 140430, rate: 0.1229 }, { up_to: 190405, rate: 0.147 }, { up_to: 265545, rate: 0.168 },
          { up_to: null, rate: 0.205 },
        ],
      },
    },
  },
};

/** Code tables win for the years they cover; the database row is the fallback. */
export function resolveTaxConfig(year: number, dbConfig?: TaxConfig | null): TaxConfig | null {
  return TAX_YEARS[year] ?? dbConfig ?? null;
}

/** Quebec payroll follows Revenu Québec rules (QPP, QPIP, provincial tax) and is not calculated here. */
export const UNSUPPORTED_PROVINCES = ["QC"];
export const isProvinceSupported = (province: string) => !UNSUPPORTED_PROVINCES.includes(province);
export const QC_WARNING = "Quebec uses Revenu Québec rules (QPP, QPIP and Quebec income tax). This payroll does not calculate Quebec deductions.";
