import { describe, expect, it } from 'vitest';
import { parseBrokerTaxPnlCsv } from '../src/parsers/brokerTaxPnl.js';
import { parseMfCentralCsvOrJson } from '../src/parsers/mfcentral.js';
import { parsePriorItrCflJson } from '../src/parsers/priorItrCfl.js';
import {
  computeCapitalGainsAndCfl,
  computeRegimeTax,
  computeScheduleAL,
  computeSimpleHra,
  computeSlabTax,
  createEmptyScheduleALInput,
  roundToNearest10,
} from '../src/rules/ay_2026_27/calculators.js';
import { AY_2026_27_RULES, AY_2026_27_RULE_SHA256 } from '../src/rules/ay_2026_27/constants.js';

function emptyCg() {
  return computeCapitalGainsAndCfl({});
}

describe('AY 2026-27 rule constants & basic helpers', () => {
  it('exposes a deterministic SHA-256 hash of the frozen rule package', () => {
    expect(AY_2026_27_RULE_SHA256).toMatch(/^[a-f0-9]{64}$/);
    expect(AY_2026_27_RULES.assessment_year).toBe('AY_2026_27');
  });

  it('rounds to nearest 10 per Sec 288A/288B without -0', () => {
    expect(roundToNearest10(1234)).toBe(1230);
    expect(roundToNearest10(1235)).toBe(1240);
    expect(roundToNearest10(-1235)).toBe(-1240);
    expect(Object.is(roundToNearest10(-4), 0)).toBe(true);
  });

  it('computes AY 2026-27 New Regime slabs accurately', () => {
    const slabs = AY_2026_27_RULES.new_regime.slabs;
    expect(computeSlabTax(400000, slabs)).toBe(0);
    expect(computeSlabTax(1200000, slabs)).toBe(60000);
    expect(computeSlabTax(1210000, slabs)).toBe(61500);
    expect(computeSlabTax(2400000, slabs)).toBe(300000);
    expect(computeSlabTax(5000000, slabs)).toBe(1080000);
    expect(computeSlabTax(5100000, slabs)).toBe(1110000);
  });
});

describe('Sec 87A rebate, marginal relief & special-rate exclusions', () => {
  it('gives full ₹60,000 rebate at ₹12L normal taxable income under New Regime', () => {
    const out = computeRegimeTax({
      regime: 'NEW',
      gross_salary_inr: 1275000,
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: emptyCg(),
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(out.total_taxable_income_inr).toBe(1200000);
    expect(out.normal_slab_tax_inr).toBe(60000);
    expect(out.rebate_87a_inr).toBe(60000);
    expect(out.total_tax_liability_inr).toBe(0);
  });

  it('applies exact marginal relief at ₹12.1L and drops it by ₹12.71L under New Regime', () => {
    const at121 = computeRegimeTax({
      regime: 'NEW',
      gross_salary_inr: 1285000,
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: emptyCg(),
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(at121.normal_slab_tax_inr).toBe(61500);
    expect(at121.rebate_87a_marginal_relief_inr).toBe(51500);
    expect(at121.tax_after_rebate_inr).toBe(10000);

    const at1271 = computeRegimeTax({
      regime: 'NEW',
      gross_salary_inr: 1346000,
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: emptyCg(),
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(at1271.rebate_87a_inr).toBe(0);
    expect(at1271.rebate_87a_marginal_relief_inr).toBe(0);
  });

  it('excludes Sec 111A and Sec 112A special-rate CG from New Regime 87A rebate and tests total income <= ₹12L', () => {
    // Case A: Normal ₹9.5L + STCG 111A ₹2L = TI ₹11.5L (<= ₹12L) -> normal slab tax rebated, STCG taxed
    const cgUnder = computeCapitalGainsAndCfl({
      brokerTaxPnl: parseBrokerTaxPnlCsv(
        `segment,stcg_111a_inr,ltcg_112a_inr\nDELIVERY,200000,0`,
        'DOC-001',
        'pnl.csv'
      ),
    });
    const under12 = computeRegimeTax({
      regime: 'NEW',
      gross_salary_inr: 1025000, // normal taxable = 9,50,000 -> slab tax = 35,000 (fully rebated)
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: cgUnder,
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(under12.total_taxable_income_inr).toBe(1150000);
    expect(under12.normal_slab_tax_inr).toBe(35000);
    expect(under12.rebate_87a_inr).toBe(35000); // ONLY normal slab tax rebated
    expect(under12.tax_stcg_111a_inr).toBe(40000); // 200k * 20%
    expect(under12.tax_after_rebate_inr).toBe(40000);

    // Case B: Normal ₹10L + STCG 111A ₹3L = TI ₹13L (> ₹12L) -> ZERO 87A rebate per Finance Act, 2025
    const cgOver = computeCapitalGainsAndCfl({
      brokerTaxPnl: parseBrokerTaxPnlCsv(
        `segment,stcg_111a_inr,ltcg_112a_inr\nDELIVERY,300000,0`,
        'DOC-002',
        'pnl_over.csv'
      ),
    });
    const over12 = computeRegimeTax({
      regime: 'NEW',
      gross_salary_inr: 1075000, // normal taxable = 10,00,000 -> slab tax = 40,000
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: cgOver,
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(over12.total_taxable_income_inr).toBe(1300000);
    expect(over12.normal_slab_tax_inr).toBe(40000);
    expect(over12.rebate_87a_inr).toBe(0);
    expect(over12.rebate_87a_marginal_relief_inr).toBe(0);
    expect(over12.tax_stcg_111a_inr).toBe(60000);
    expect(over12.tax_after_rebate_inr).toBe(100000);
  });

  it('applies Old Regime 87A rebate up to ₹5L and excludes 112A (Sec 112A(6))', () => {
    const cg = computeCapitalGainsAndCfl({
      brokerTaxPnl: parseBrokerTaxPnlCsv(
        `segment,stcg_111a_inr,ltcg_112a_inr\nDELIVERY,0,225000`,
        'DOC-001',
        'pnl.csv'
      ),
    });
    const out = computeRegimeTax({
      regime: 'OLD',
      gross_salary_inr: 300000, // normal taxable = 250k -> tax 0, TI = 475k (<= 5L)
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: cg,
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(out.total_taxable_income_inr).toBe(475000);
    expect(out.tax_ltcg_112a_inr).toBe(12500);
    expect(out.rebate_87a_inr).toBe(0); // 112A excluded
    expect(out.tax_after_rebate_inr).toBe(12500);

    const normal5l = computeRegimeTax({
      regime: 'OLD',
      gross_salary_inr: 550000,
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: emptyCg(),
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(normal5l.rebate_87a_inr).toBe(12500);
    expect(normal5l.total_tax_liability_inr).toBe(0);
  });
});

describe('Simple HRA (Sec 10(13A)), 80CCD(2), 80C & 80TTA caps', () => {
  it('computes metro vs non-metro HRA, landlord PAN flag, and Form 16 fallback', () => {
    const metro = computeSimpleHra({
      basic_plus_da_inr: 1000000,
      hra_received_inr: 500000,
      rent_paid_inr: 650000,
      is_metro: true,
    });
    expect(metro.exempt_hra_inr).toBe(500000);
    expect(metro.landlord_pan_required).toBe(true);
    expect(metro.used_form16_fallback).toBe(false);

    const nonMetro = computeSimpleHra({
      basic_plus_da_inr: 1000000,
      hra_received_inr: 500000,
      rent_paid_inr: 650000,
      is_metro: false,
    });
    expect(nonMetro.city_cap_inr).toBe(400000);
    expect(nonMetro.exempt_hra_inr).toBe(400000);

    const fallback = computeSimpleHra({
      basic_plus_da_inr: 0,
      hra_received_inr: 0,
      rent_paid_inr: 90000,
      is_metro: true,
      form16_hra_fallback_inr: 180000,
    });
    expect(fallback.used_form16_fallback).toBe(true);
    expect(fallback.exempt_hra_inr).toBe(180000);
    expect(fallback.landlord_pan_required).toBe(false);
    expect(fallback.sec_194ib_rent_tds_alert).toBe(false);

    const exact6l = computeSimpleHra({
      basic_plus_da_inr: 1000000,
      hra_received_inr: 400000,
      rent_paid_inr: 600000,
      is_metro: false,
    });
    expect(exact6l.sec_194ib_rent_tds_alert).toBe(false);
    expect(nonMetro.sec_194ib_rent_tds_alert).toBe(true); // ₹6.5L > ₹6L
  });

  it('caps 80CCD(2) at 14% (New) vs 10% (Old), 80C at ₹1.5L, and 80TTA on savings only', () => {
    const base = {
      gross_salary_inr: 2000000,
      basic_plus_da_inr: 1000000,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 40000, // 8k savings + 32k FD
      savings_interest_inr: 8000,
      dividend_income_inr: 0,
      capital_gains: emptyCg(),
      nps_80ccd2_inr: 200000,
      deduction_80c_inr: 200000,
      deduction_80ccd1b_inr: 80000,
      deduction_80d_inr: 100000,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    };

    const newR = computeRegimeTax({ ...base, regime: 'NEW' });
    expect(newR.chapter_via.sec_80ccd2_inr).toBe(140000);
    expect(newR.chapter_via.sec_80c_inr).toBe(0);
    expect(newR.chapter_via.sec_80tta_inr).toBe(0);

    const oldR = computeRegimeTax({ ...base, regime: 'OLD' });
    expect(oldR.chapter_via.sec_80ccd2_inr).toBe(100000);
    expect(oldR.chapter_via.sec_80c_inr).toBe(150000);
    expect(oldR.chapter_via.sec_80ccd1b_inr).toBe(50000);
    expect(oldR.chapter_via.sec_80d_inr).toBe(75000);
    expect(oldR.chapter_via.sec_80tta_inr).toBe(8000); // FD excluded
  });

  it('prevents Chapter VI-A deductions from reducing special-rate capital gains (Sec 80A(2))', () => {
    const cg = computeCapitalGainsAndCfl({
      brokerTaxPnl: parseBrokerTaxPnlCsv(
        `segment,stcg_111a_inr,ltcg_112a_inr\nDELIVERY,200000,0`,
        'DOC-001',
        'pnl.csv'
      ),
    });
    const oldR = computeRegimeTax({
      regime: 'OLD',
      gross_salary_inr: 100000, // net salary = 50,000
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: cg,
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 150000,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(oldR.chapter_via.total_allowed_inr).toBe(50000);
    // Unexhausted BEL (250k) reduces STCG 111A (200k) to 0
    expect(oldR.unexhausted_bel_used_inr).toBe(200000);
    expect(oldR.adjusted_stcg_111a_inr).toBe(0);
    expect(oldR.total_tax_liability_inr).toBe(0);
  });
});

describe('Schedule CG, 112A, CYLA, BFLA & CFL', () => {
  it('enforces STCL vs STCG/LTCG, forbids LTCL vs STCG, handles BFLA oldest-first and 8-AY expiry', () => {
    const broker = parseBrokerTaxPnlCsv(
      `segment,stcg_111a_inr,ltcg_112a_inr\nDELIVERY,40000,150000`,
      'DOC-001',
      'pnl.csv'
    );
    const mf = parseMfCentralCsvOrJson(
      `folio,scheme,fund_type,stcg_inr,ltcg_inr\nF1,Debt,DEBT,10000,-30000`,
      'DOC-002',
      'mfc.csv'
    );
    const prior = parsePriorItrCflJson(
      JSON.stringify({
        prior_ay: 'AY_2025_26',
        filing_section: '139(1)',
        cfl_losses: [
          { loss_ay: 'AY_2018_19', stcl_inr: 25000, ltcl_inr: 20000 }, // 8th year -> expires after AY 2026-27
          { loss_ay: 'AY_2025_26', stcl_inr: 5000, ltcl_inr: 10000 },
        ],
      }),
      'DOC-003',
      'prior.json'
    );

    const out = computeCapitalGainsAndCfl({
      brokerTaxPnl: broker,
      mfCentral: mf,
      priorCfl: prior,
    });
    // CYLA: Debt LTCL 30k offsets LTCG 112A (150k -> 120k), NOT STCG
    expect(out.cyla_ltcl_absorbed_inr).toBe(30000);
    // BFLA: AY_2018_19 STCL 25k offsets stcg_slab 10k + stcg_111a 15k (remaining 111a = 25k)
    // AY_2018_19 LTCL 20k offsets ltcg_112a (120k -> 100k)
    // AY_2025_26 STCL 5k offsets stcg_111a (25k -> 20k)
    // AY_2025_26 LTCL 10k offsets ltcg_112a (100k -> 90k)
    expect(out.net_stcg_slab_inr).toBe(0);
    expect(out.net_stcg_111a_inr).toBe(20000);
    expect(out.net_ltcg_112a_inr).toBe(90000);
    expect(out.taxable_ltcg_112a_inr).toBe(0); // below ₹1.25L
    expect(out.total_stcl_cf_to_ay2027_28_inr).toBe(0);
    expect(out.total_ltcl_cf_to_ay2027_28_inr).toBe(0);
  });

  it('expires unabsorbed AY 2018-19 loss after AY 2026-27 and carries forward new AY 2026-27 loss', () => {
    const broker = parseBrokerTaxPnlCsv(
      `segment,stcg_111a_inr,ltcg_112a_inr\nDELIVERY,-18000,0`,
      'DOC-001',
      'pnl.csv'
    );
    const prior = parsePriorItrCflJson(
      JSON.stringify({
        prior_ay: 'AY_2025_26',
        filing_section: '139(1)',
        cfl_losses: [{ loss_ay: 'AY_2018_19', stcl_inr: 12000, ltcl_inr: 0 }],
      }),
      'DOC-002',
      'prior.json'
    );
    const out = computeCapitalGainsAndCfl({ brokerTaxPnl: broker, priorCfl: prior });
    expect(out.cfl_carry_forward_rows).toHaveLength(2);
    expect(out.cfl_carry_forward_rows[0]?.expires_after_ay_2026_27).toBe(true);
    expect(out.cfl_carry_forward_rows[0]?.expired_stcl_inr).toBe(12000);
    expect(out.cfl_carry_forward_rows[1]?.loss_ay).toBe('AY_2026_27');
    expect(out.cfl_carry_forward_rows[1]?.stcl_cf_inr).toBe(18000);
    expect(out.total_stcl_cf_to_ay2027_28_inr).toBe(18000);
  });

  it('forfeits prior losses filed belatedly u/s 139(4)', () => {
    const broker = parseBrokerTaxPnlCsv(
      `segment,stcg_111a_inr,ltcg_112a_inr\nDELIVERY,50000,0`,
      'DOC-001',
      'pnl.csv'
    );
    const prior = parsePriorItrCflJson(
      JSON.stringify({
        prior_ay: 'AY_2025_26',
        filing_section: '139(4)',
        cfl_losses: [{ loss_ay: 'AY_2025_26', stcl_inr: 50000, ltcl_inr: 0 }],
      }),
      'DOC-002',
      'prior.json'
    );
    const out = computeCapitalGainsAndCfl({ brokerTaxPnl: broker, priorCfl: prior });
    expect(out.belated_forfeiture_applied).toBe(true);
    expect(out.net_stcg_111a_inr).toBe(50000);
  });
});

describe('Surcharge (> ₹50L), marginal relief, caps & Schedule AL', () => {
  it('computes exact New Regime marginal relief at ₹51L', () => {
    const out = computeRegimeTax({
      regime: 'NEW',
      gross_salary_inr: 5175000,
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: emptyCg(),
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(out.total_taxable_income_inr).toBe(5100000);
    expect(out.normal_slab_tax_inr).toBe(1110000);
    expect(out.surcharge_gross_inr).toBe(111000);
    expect(out.surcharge_marginal_relief_inr).toBe(41000);
    expect(out.surcharge_net_inr).toBe(70000);
    expect(out.cess_inr).toBe(47200);
    expect(out.total_tax_liability_inr).toBe(1227200);
  });

  it('caps surcharge at 15% on dividends & 111A/112A when TI > ₹2Cr, and caps New Regime at 25% vs Old 37% above ₹5Cr', () => {
    const cg = computeCapitalGainsAndCfl({
      brokerTaxPnl: parseBrokerTaxPnlCsv(
        `segment,stcg_111a_inr,ltcg_112a_inr\nDELIVERY,2000000,0`,
        'DOC-001',
        'pnl.csv'
      ),
    });
    const base = {
      gross_salary_inr: 52075000,
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 1000000, // dividend
      savings_interest_inr: 0,
      dividend_income_inr: 1000000,
      capital_gains: cg,
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    };

    const newR = computeRegimeTax({ ...base, regime: 'NEW' });
    expect(newR.surcharge_rate_normal).toBe(0.25);
    expect(newR.surcharge_rate_special).toBe(0.15);

    const oldR = computeRegimeTax({ ...base, regime: 'OLD' });
    expect(oldR.surcharge_rate_normal).toBe(0.37);
    expect(oldR.surcharge_rate_special).toBe(0.15);
  });

  it('triggers marginal relief at ₹1.01 Cr', () => {
    const out = computeRegimeTax({
      regime: 'NEW',
      gross_salary_inr: 10175000,
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: emptyCg(),
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    expect(out.surcharge_rate_normal).toBe(0.15);
    expect(out.surcharge_marginal_relief_inr).toBeGreaterThan(0);
  });

  it('caps surcharge at 15% on Sec 112 LTCG (incl. US > 24m) while foreign STCG (slab) has no 15% cap', () => {
    const cg = computeCapitalGainsAndCfl({
      usEquityStcgSlabInr: 1000000, // foreign STCG <= 24m (slab rate, NO 15% cap)
      usEquityLtcg112Inr: 2000000, // foreign LTCG > 24m (Sec 112, 15% cap)
    });
    const outNew = computeRegimeTax({
      regime: 'NEW',
      gross_salary_inr: 52075000,
      basic_plus_da_inr: 0,
      hra_exempt_10_13a_inr: 0,
      lta_10_5_inr: 0,
      professional_tax_inr: 0,
      schedule_os_total_inr: 0,
      savings_interest_inr: 0,
      dividend_income_inr: 0,
      capital_gains: cg,
      nps_80ccd2_inr: 0,
      deduction_80c_inr: 0,
      deduction_80ccd1b_inr: 0,
      deduction_80d_inr: 0,
      deduction_80g_inr: 0,
      total_taxes_paid_inr: 0,
    });
    // normalTaxable includes 10L foreign STCG -> taxed at 25% surcharge (New Regime cap)
    expect(outNew.surcharge_rate_normal).toBe(0.25);
    expect(outNew.surcharge_rate_special).toBe(0.15);
    expect(outNew.tax_ltcg_112_inr).toBe(250000); // 20L * 12.5%
    expect(outNew.surcharge_gross_inr).toBe(
      Math.round((outNew.normal_slab_tax_inr * 0.25 + outNew.tax_ltcg_112_inr * 0.15) * 100) / 100
    );
  });

  it('triggers Schedule AL strictly above ₹1 Crore (decoupled from ₹50L surcharge) and prompts when unconfirmed', () => {
    const baseAl = {
      ...createEmptyScheduleALInput(),
      bank_deposits_inr: 1500000,
      shares_and_securities_cost_inr: 2500000,
      liabilities_inr: 500000,
    };
    expect(computeScheduleAL(baseAl, 5000000).applicable).toBe(false);
    expect(computeScheduleAL(baseAl, 7500000).applicable).toBe(false);
    expect(computeScheduleAL(baseAl, 10000000).applicable).toBe(false);

    const above = computeScheduleAL(baseAl, 10000010);
    expect(above.applicable).toBe(true);
    expect(above.net_assets_inr).toBe(3500000);
    expect(above.missing_prompts.length).toBeGreaterThan(0);

    const confirmed = computeScheduleAL({ ...baseAl, confirmed_by_user: true }, 10000010);
    expect(confirmed.missing_prompts).toHaveLength(0);
  });
});
