import { sha256Hex } from '../../utils/hash.js';

export interface TaxSlab {
  readonly upto: number | null;
  readonly rate: number;
}

export const AY_2026_27_RULES = {
  rule_package_version: 'ay_2026_27@1.0.0',
  assessment_year: 'AY_2026_27',
  financial_year: 'FY_2025_26',
  effective_date: '2025-04-01',
  filing_deadline_revised: '2026-12-31',
  v1_fee_free_revised_deadline: '2026-12-31',
  statutory_revised_deadline_paid: '2027-03-31',
  statutory_sources: [
    'Finance Act, 2025',
    'Finance (No. 2) Act, 2024',
    'Finance Act, 2026',
    'CBDT Notification No. 46/2026',
    'Income-tax Act, 1961',
    'Income-tax Rules, 1962 (Rules 2A, 9D, 115 & 128)',
    'CBDT Circular 8/2013',
  ],
  new_regime: {
    section: 'Sec 115BAC(1A)',
    standard_deduction_inr: 75000,
    basic_exemption_limit_inr: 400000,
    slabs: [
      { upto: 400000, rate: 0 },
      { upto: 800000, rate: 0.05 },
      { upto: 1200000, rate: 0.1 },
      { upto: 1600000, rate: 0.15 },
      { upto: 2000000, rate: 0.2 },
      { upto: 2400000, rate: 0.25 },
      { upto: null, rate: 0.3 },
    ] as readonly TaxSlab[],
    rebate_87a_income_limit_inr: 1200000,
    rebate_87a_max_inr: 60000,
    rebate_87a_marginal_relief: true,
    rebate_87a_excludes_special_rates: true,
    nps_80ccd2_private_cap_pct: 0.14,
    surcharge_max_rate: 0.25,
  },
  old_regime: {
    section: 'Normal Provisions (Age < 60, ROR)',
    standard_deduction_inr: 50000,
    basic_exemption_limit_inr: 250000,
    slabs: [
      { upto: 250000, rate: 0 },
      { upto: 500000, rate: 0.05 },
      { upto: 1000000, rate: 0.2 },
      { upto: null, rate: 0.3 },
    ] as readonly TaxSlab[],
    rebate_87a_income_limit_inr: 500000,
    rebate_87a_max_inr: 12500,
    rebate_87a_marginal_relief: false,
    rebate_87a_excludes_112a: true,
    hra_metro_pct: 0.5,
    hra_non_metro_pct: 0.4,
    hra_rent_floor_pct: 0.1,
    hra_landlord_pan_threshold_inr: 100000,
    hra_194ib_annual_rent_threshold_inr: 600000,
    cap_80c_inr: 150000,
    cap_80ccd1b_inr: 50000,
    nps_80ccd2_private_cap_pct: 0.1,
    cap_80d_under60_max_inr: 75000,
    cap_80tta_inr: 10000,
    surcharge_max_rate: 0.37,
  },
  capital_gains: {
    stcg_111a_rate: 0.2,
    ltcg_112a_rate: 0.125,
    ltcg_112a_exemption_inr: 125000,
    ltcg_112_rate: 0.125,
    cfl_carry_forward_years: 8,
  },
  surcharge: {
    thresholds: {
      t50l: 5000000,
      t1cr: 10000000,
      t2cr: 20000000,
      t5cr: 50000000,
    },
    rates: {
      r10: 0.1,
      r15: 0.15,
      r25: 0.25,
      r37: 0.37,
    },
    special_income_cap_rate: 0.15,
    schedule_al_threshold_inr: 10000000,
  },
  cess_rate: 0.04,
  rounding_multiple_inr: 10,
  advance_tax_234b_threshold_inr: 10000,
  advance_tax_234b_ratio: 0.9,
} as const;

export const AY_2026_27_RULE_SHA256: string = sha256Hex(JSON.stringify(AY_2026_27_RULES));
