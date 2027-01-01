import { round2 } from '../../parsers/csv.js';
import type { ParsedBrokerTaxPnl } from '../../parsers/brokerTaxPnl.js';
import type { ParsedMfCentralSummary } from '../../parsers/mfcentral.js';
import type { ParsedPriorItrCfl } from '../../parsers/priorItrCfl.js';
import { AY_2026_27_RULES, type TaxSlab } from './constants.js';

export type TaxRegime = 'NEW' | 'OLD';

export function roundToNearest10(amount: number): number {
  const rounded = Math.sign(amount) * Math.round(Math.abs(amount) / 10) * 10;
  return rounded === 0 ? 0 : rounded;
}

export function computeSlabTax(taxableIncome: number, slabs: readonly TaxSlab[]): number {
  const income = Math.max(0, taxableIncome);
  let prevUpto = 0;
  let tax = 0;

  for (const slab of slabs) {
    if (income <= prevUpto) break;
    const upper = slab.upto === null ? income : Math.min(income, slab.upto);
    const slice = Math.max(0, upper - prevUpto);
    tax += slice * slab.rate;
    if (slab.upto === null) break;
    prevUpto = slab.upto;
  }

  return round2(tax);
}

export interface HraCalculatorInput {
  basic_plus_da_inr: number;
  hra_received_inr: number;
  rent_paid_inr: number;
  is_metro: boolean;
  form16_hra_fallback_inr?: number;
}

export interface HraComputationResult {
  actual_hra_inr: number;
  rent_minus_10pct_basic_inr: number;
  city_cap_inr: number;
  exempt_hra_inr: number;
  used_form16_fallback: boolean;
  landlord_pan_required: boolean;
  sec_194ib_rent_tds_alert: boolean;
  is_metro: boolean;
  rule_ref: string;
}

export function computeSimpleHra(input: HraCalculatorInput): HraComputationResult {
  const landlordPanRequired = input.rent_paid_inr > AY_2026_27_RULES.old_regime.hra_landlord_pan_threshold_inr;
  const sec194ibAlert =
    input.rent_paid_inr > AY_2026_27_RULES.old_regime.hra_194ib_annual_rent_threshold_inr;

  if (input.basic_plus_da_inr > 0 && input.hra_received_inr > 0 && input.rent_paid_inr > 0) {
    const actualHra = round2(input.hra_received_inr);
    const rentMinusFloor = round2(
      Math.max(0, input.rent_paid_inr - AY_2026_27_RULES.old_regime.hra_rent_floor_pct * input.basic_plus_da_inr)
    );
    const pct = input.is_metro
      ? AY_2026_27_RULES.old_regime.hra_metro_pct
      : AY_2026_27_RULES.old_regime.hra_non_metro_pct;
    const cityCap = round2(pct * input.basic_plus_da_inr);
    const exempt = round2(Math.min(actualHra, rentMinusFloor, cityCap));

    return {
      actual_hra_inr: actualHra,
      rent_minus_10pct_basic_inr: rentMinusFloor,
      city_cap_inr: cityCap,
      exempt_hra_inr: exempt,
      used_form16_fallback: false,
      landlord_pan_required: landlordPanRequired,
      sec_194ib_rent_tds_alert: sec194ibAlert,
      is_metro: input.is_metro,
      rule_ref: 'Sec 10(13A) & Rule 2A',
    };
  }

  return {
    actual_hra_inr: round2(Math.max(0, input.hra_received_inr)),
    rent_minus_10pct_basic_inr: 0,
    city_cap_inr: 0,
    exempt_hra_inr: round2(Math.max(0, input.form16_hra_fallback_inr ?? 0)),
    used_form16_fallback: true,
    landlord_pan_required: landlordPanRequired,
    sec_194ib_rent_tds_alert: sec194ibAlert,
    is_metro: input.is_metro,
    rule_ref: 'Sec 10(13A) & Rule 2A',
  };
}

export interface CapitalGainsCflInput {
  brokerTaxPnl?: ParsedBrokerTaxPnl | null;
  mfCentral?: ParsedMfCentralSummary | null;
  priorCfl?: ParsedPriorItrCfl | null;
  usEquityStcgSlabInr?: number;
  usEquityLtcg112Inr?: number;
}

export interface CflCarryForwardRow {
  loss_ay: string;
  stcl_cf_inr: number;
  ltcl_cf_inr: number;
  expires_after_ay_2026_27: boolean;
  expired_stcl_inr: number;
  expired_ltcl_inr: number;
}

export interface CapitalGainsCflResult {
  raw_stcg_111a_inr: number;
  raw_stcg_slab_inr: number;
  raw_ltcg_112a_inr: number;
  raw_ltcg_112_inr: number;
  cyla_stcl_absorbed_inr: number;
  cyla_ltcl_absorbed_inr: number;
  current_year_stcl_unabsorbed_inr: number;
  current_year_ltcl_unabsorbed_inr: number;
  bfla_stcl_absorbed_inr: number;
  bfla_ltcl_absorbed_inr: number;
  net_stcg_slab_inr: number;
  net_stcg_111a_inr: number;
  net_ltcg_112_inr: number;
  net_ltcg_112a_inr: number;
  ltcg_112a_exemption_used_inr: number;
  taxable_ltcg_112a_inr: number;
  has_grandfathering_fmv: boolean;
  belated_forfeiture_applied: boolean;
  prior_expired_excluded_inr: number;
  cfl_carry_forward_rows: CflCarryForwardRow[];
  total_stcl_cf_to_ay2027_28_inr: number;
  total_ltcl_cf_to_ay2027_28_inr: number;
  rule_refs: string[];
}

function parseAyStartYear(ayLabel: string): number | null {
  const m = /(\d{4})/.exec(ayLabel);
  return m?.[1] ? Number(m[1]) : null;
}

export function computeCapitalGainsAndCfl(input: CapitalGainsCflInput): CapitalGainsCflResult {
  const { brokerTaxPnl, mfCentral, priorCfl } = input;
  const rawStcg111a = round2((brokerTaxPnl?.stcg_111a_inr ?? 0) + (mfCentral?.equity_stcg_inr ?? 0));
  const rawStcgSlab = round2((mfCentral?.debt_other_stcg_inr ?? 0) + (input.usEquityStcgSlabInr ?? 0));
  const rawLtcg112a = round2((brokerTaxPnl?.ltcg_112a_inr ?? 0) + (mfCentral?.equity_ltcg_112a_inr ?? 0));
  const rawLtcg112 = round2((mfCentral?.debt_other_ltcg_inr ?? 0) + (input.usEquityLtcg112Inr ?? 0));

  // Split positive gains vs current-year losses
  let stcgSlab = Math.max(0, rawStcgSlab);
  let stcg111a = Math.max(0, rawStcg111a);
  let ltcg112 = Math.max(0, rawLtcg112);
  let ltcg112a = Math.max(0, rawLtcg112a);

  let cyStcl = round2(Math.max(0, -rawStcgSlab) + Math.max(0, -rawStcg111a));
  let cyLtcl = round2(Math.max(0, -rawLtcg112) + Math.max(0, -rawLtcg112a));

  const absorb = (loss: number, target: number): { remLoss: number; remTarget: number; used: number } => {
    const used = round2(Math.min(loss, target));
    return { remLoss: round2(loss - used), remTarget: round2(target - used), used };
  };

  // CYLA (Sec 70(2)/(3)): STCL vs stcg_slab -> stcg_111a -> ltcg_112 -> ltcg_112a
  let cylaStclAbsorbed = 0;
  let r = absorb(cyStcl, stcgSlab);
  cyStcl = r.remLoss; stcgSlab = r.remTarget; cylaStclAbsorbed = round2(cylaStclAbsorbed + r.used);
  r = absorb(cyStcl, stcg111a);
  cyStcl = r.remLoss; stcg111a = r.remTarget; cylaStclAbsorbed = round2(cylaStclAbsorbed + r.used);
  r = absorb(cyStcl, ltcg112);
  cyStcl = r.remLoss; ltcg112 = r.remTarget; cylaStclAbsorbed = round2(cylaStclAbsorbed + r.used);
  r = absorb(cyStcl, ltcg112a);
  cyStcl = r.remLoss; ltcg112a = r.remTarget; cylaStclAbsorbed = round2(cylaStclAbsorbed + r.used);

  // CYLA: LTCL vs ltcg_112 -> ltcg_112a ONLY (never against STCG)
  let cylaLtclAbsorbed = 0;
  r = absorb(cyLtcl, ltcg112);
  cyLtcl = r.remLoss; ltcg112 = r.remTarget; cylaLtclAbsorbed = round2(cylaLtclAbsorbed + r.used);
  r = absorb(cyLtcl, ltcg112a);
  cyLtcl = r.remLoss; ltcg112a = r.remTarget; cylaLtclAbsorbed = round2(cylaLtclAbsorbed + r.used);

  // BFLA (Sec 74): oldest AY first
  const eligibleRows = [...(priorCfl?.rows ?? [])]
    .filter((row) => row.eligible_for_ay_2026_27 && !row.expired)
    .sort((a, b) => (parseAyStartYear(a.loss_ay) ?? 9999) - (parseAyStartYear(b.loss_ay) ?? 9999));

  let bflaStclAbsorbed = 0;
  let bflaLtclAbsorbed = 0;
  const cfRows: CflCarryForwardRow[] = [];

  for (const row of eligibleRows) {
    let remStcl = round2(Math.max(0, row.stcl_inr));
    let remLtcl = round2(Math.max(0, row.ltcl_inr));

    r = absorb(remStcl, stcgSlab);
    remStcl = r.remLoss; stcgSlab = r.remTarget; bflaStclAbsorbed = round2(bflaStclAbsorbed + r.used);
    r = absorb(remStcl, stcg111a);
    remStcl = r.remLoss; stcg111a = r.remTarget; bflaStclAbsorbed = round2(bflaStclAbsorbed + r.used);
    r = absorb(remStcl, ltcg112);
    remStcl = r.remLoss; ltcg112 = r.remTarget; bflaStclAbsorbed = round2(bflaStclAbsorbed + r.used);
    r = absorb(remStcl, ltcg112a);
    remStcl = r.remLoss; ltcg112a = r.remTarget; bflaStclAbsorbed = round2(bflaStclAbsorbed + r.used);

    r = absorb(remLtcl, ltcg112);
    remLtcl = r.remLoss; ltcg112 = r.remTarget; bflaLtclAbsorbed = round2(bflaLtclAbsorbed + r.used);
    r = absorb(remLtcl, ltcg112a);
    remLtcl = r.remLoss; ltcg112a = r.remTarget; bflaLtclAbsorbed = round2(bflaLtclAbsorbed + r.used);

    if (remStcl > 0 || remLtcl > 0) {
      const startYear = parseAyStartYear(row.loss_ay);
      const expiresAfterThisAy =
        startYear !== null && 2026 - startYear >= AY_2026_27_RULES.capital_gains.cfl_carry_forward_years;
      cfRows.push({
        loss_ay: row.loss_ay,
        stcl_cf_inr: expiresAfterThisAy ? 0 : remStcl,
        ltcl_cf_inr: expiresAfterThisAy ? 0 : remLtcl,
        expires_after_ay_2026_27: expiresAfterThisAy,
        expired_stcl_inr: expiresAfterThisAy ? remStcl : 0,
        expired_ltcl_inr: expiresAfterThisAy ? remLtcl : 0,
      });
    }
  }

  if (cyStcl > 0 || cyLtcl > 0) {
    cfRows.push({
      loss_ay: 'AY_2026_27',
      stcl_cf_inr: cyStcl,
      ltcl_cf_inr: cyLtcl,
      expires_after_ay_2026_27: false,
      expired_stcl_inr: 0,
      expired_ltcl_inr: 0,
    });
  }

  const exemptionUsed = round2(Math.min(ltcg112a, AY_2026_27_RULES.capital_gains.ltcg_112a_exemption_inr));
  const taxable112a = round2(Math.max(0, ltcg112a - exemptionUsed));
  const totalStclCf = round2(cfRows.reduce((acc, row) => acc + row.stcl_cf_inr, 0));
  const totalLtclCf = round2(cfRows.reduce((acc, row) => acc + row.ltcl_cf_inr, 0));

  return {
    raw_stcg_111a_inr: rawStcg111a,
    raw_stcg_slab_inr: rawStcgSlab,
    raw_ltcg_112a_inr: rawLtcg112a,
    raw_ltcg_112_inr: rawLtcg112,
    cyla_stcl_absorbed_inr: cylaStclAbsorbed,
    cyla_ltcl_absorbed_inr: cylaLtclAbsorbed,
    current_year_stcl_unabsorbed_inr: cyStcl,
    current_year_ltcl_unabsorbed_inr: cyLtcl,
    bfla_stcl_absorbed_inr: bflaStclAbsorbed,
    bfla_ltcl_absorbed_inr: bflaLtclAbsorbed,
    net_stcg_slab_inr: round2(stcgSlab),
    net_stcg_111a_inr: round2(stcg111a),
    net_ltcg_112_inr: round2(ltcg112),
    net_ltcg_112a_inr: round2(ltcg112a),
    ltcg_112a_exemption_used_inr: exemptionUsed,
    taxable_ltcg_112a_inr: taxable112a,
    has_grandfathering_fmv: Boolean(brokerTaxPnl?.has_grandfathering_fmv),
    belated_forfeiture_applied: Boolean(priorCfl?.belated_forfeiture_risk),
    prior_expired_excluded_inr: priorCfl?.expired_total_inr ?? 0,
    cfl_carry_forward_rows: cfRows,
    total_stcl_cf_to_ay2027_28_inr: totalStclCf,
    total_ltcl_cf_to_ay2027_28_inr: totalLtclCf,
    rule_refs: ['Sec 70(2)/(3)', 'Sec 74', 'Sec 111A (20%)', 'Sec 112 (12.5%)', 'Sec 112A (12.5% > ₹1.25L)'],
  };
}

export interface RegimeChapterViaBreakdown {
  sec_80c_inr: number;
  sec_80ccd1b_inr: number;
  sec_80ccd2_inr: number;
  sec_80d_inr: number;
  sec_80tta_inr: number;
  sec_80g_inr: number;
  total_raw_inr: number;
  total_allowed_inr: number;
}

export interface RegimeTaxInput {
  regime: TaxRegime;
  gross_salary_inr: number;
  basic_plus_da_inr: number;
  hra_exempt_10_13a_inr: number;
  lta_10_5_inr: number;
  professional_tax_inr: number;
  schedule_os_total_inr: number;
  savings_interest_inr: number;
  dividend_income_inr: number;
  capital_gains: CapitalGainsCflResult;
  nps_80ccd2_inr: number;
  deduction_80c_inr: number;
  deduction_80ccd1b_inr: number;
  deduction_80d_inr: number;
  deduction_80g_inr: number;
  total_taxes_paid_inr: number;
}

export interface RegimeTaxComputation {
  regime: TaxRegime;
  gross_salary_inr: number;
  standard_deduction_inr: number;
  hra_exempt_inr: number;
  lta_exempt_inr: number;
  professional_tax_inr: number;
  net_salary_inr: number;
  schedule_os_total_inr: number;
  normal_gti_inr: number;
  special_cg_total_inr: number;
  gross_total_income_inr: number;
  chapter_via: RegimeChapterViaBreakdown;
  normal_taxable_inr: number;
  total_taxable_income_inr: number;
  unexhausted_bel_used_inr: number;
  adjusted_stcg_111a_inr: number;
  adjusted_ltcg_112_inr: number;
  adjusted_ltcg_112a_inr: number;
  taxable_ltcg_112a_inr: number;
  normal_slab_tax_inr: number;
  tax_stcg_111a_inr: number;
  tax_ltcg_112_inr: number;
  tax_ltcg_112a_inr: number;
  special_cg_tax_inr: number;
  tax_before_rebate_inr: number;
  rebate_87a_inr: number;
  rebate_87a_marginal_relief_inr: number;
  tax_after_rebate_inr: number;
  surcharge_rate_normal: number;
  surcharge_rate_special: number;
  surcharge_gross_inr: number;
  surcharge_marginal_relief_inr: number;
  surcharge_net_inr: number;
  cess_inr: number;
  total_tax_liability_inr: number;
  total_taxes_paid_inr: number;
  net_tax_payable_inr: number;
  nps_80ccd2_cap_applied: boolean;
}

interface CoreTaxEval {
  normalSlabTax: number;
  taxNonDiv: number;
  taxDividend: number;
  unexhaustedBelUsed: number;
  adj111a: number;
  adj112: number;
  adj112a: number;
  taxable112a: number;
  tax111a: number;
  tax112: number;
  tax112a: number;
  specialCgTax: number;
  taxBeforeRebate: number;
  rebate87a: number;
  rebate87aMarginalRelief: number;
  taxAfterRebate: number;
  rateOther: number;
  rateSpecial: number;
  grossSurcharge: number;
}

function evalBaseTaxAndSurcharge(
  regime: TaxRegime,
  otherNormal: number,
  divIncome: number,
  s111a: number,
  l112: number,
  l112aGross: number
): CoreTaxEval {
  const slabs = regime === 'NEW' ? AY_2026_27_RULES.new_regime.slabs : AY_2026_27_RULES.old_regime.slabs;
  const bel =
    regime === 'NEW'
      ? AY_2026_27_RULES.new_regime.basic_exemption_limit_inr
      : AY_2026_27_RULES.old_regime.basic_exemption_limit_inr;

  const cleanOther = round2(Math.max(0, otherNormal));
  const cleanDiv = round2(Math.max(0, divIncome));
  const normalTaxable = round2(cleanOther + cleanDiv);
  const ti = round2(normalTaxable + s111a + l112 + l112aGross);

  // Unexhausted BEL adjustment for resident individuals (highest tax rate first)
  let remBel = round2(Math.max(0, bel - normalTaxable));
  const used111a = round2(Math.min(remBel, s111a));
  const adj111a = round2(s111a - used111a);
  remBel = round2(remBel - used111a);

  const used112 = round2(Math.min(remBel, l112));
  const adj112 = round2(l112 - used112);
  remBel = round2(remBel - used112);

  const used112a = round2(Math.min(remBel, l112aGross));
  const adj112a = round2(l112aGross - used112a);
  remBel = round2(remBel - used112a);

  const unexhaustedBelUsed = round2(used111a + used112 + used112a);
  const taxable112a = round2(Math.max(0, adj112a - AY_2026_27_RULES.capital_gains.ltcg_112a_exemption_inr));

  const normalSlabTax = computeSlabTax(normalTaxable, slabs);
  const taxNonDiv = computeSlabTax(cleanOther, slabs);
  const taxDividend = round2(Math.max(0, normalSlabTax - taxNonDiv));

  const tax111a = round2(adj111a * AY_2026_27_RULES.capital_gains.stcg_111a_rate);
  const tax112 = round2(adj112 * AY_2026_27_RULES.capital_gains.ltcg_112_rate);
  const tax112a = round2(taxable112a * AY_2026_27_RULES.capital_gains.ltcg_112a_rate);
  const specialCgTax = round2(tax111a + tax112 + tax112a);
  const taxBeforeRebate = round2(normalSlabTax + specialCgTax);

  let rebate87a = 0;
  let rebate87aMarginalRelief = 0;
  if (regime === 'NEW') {
    // Finance Act, 2025: total income (incl. special-rate CG) tested against ₹12L limit,
    // while rebate / marginal relief applies strictly to normal slab tax (never 111A/112/112A).
    const limit = AY_2026_27_RULES.new_regime.rebate_87a_income_limit_inr;
    const maxRebate = AY_2026_27_RULES.new_regime.rebate_87a_max_inr;
    if (ti <= limit) {
      rebate87a = round2(Math.min(normalSlabTax, maxRebate));
    } else if (normalSlabTax > ti - limit) {
      rebate87aMarginalRelief = round2(normalSlabTax - (ti - limit));
    }
  } else {
    const limit = AY_2026_27_RULES.old_regime.rebate_87a_income_limit_inr;
    const maxRebate = AY_2026_27_RULES.old_regime.rebate_87a_max_inr;
    if (ti <= limit) {
      // Sec 112A(6) excludes Sec 112A tax from Sec 87A rebate
      const eligibleTax = round2(normalSlabTax + tax111a + tax112);
      rebate87a = round2(Math.min(eligibleTax, maxRebate));
    }
  }

  const taxAfterRebate = round2(Math.max(0, taxBeforeRebate - rebate87a - rebate87aMarginalRelief));

  const { t50l, t1cr, t2cr, t5cr } = AY_2026_27_RULES.surcharge.thresholds;
  const { r10, r15, r25, r37 } = AY_2026_27_RULES.surcharge.rates;
  let rateOther = 0;
  let rateSpecial = 0;

  if (ti <= t50l) {
    rateOther = 0;
    rateSpecial = 0;
  } else if (ti <= t1cr) {
    rateOther = r10;
    rateSpecial = r10;
  } else if (ti <= t2cr) {
    rateOther = r15;
    rateSpecial = r15;
  } else if (cleanOther <= t2cr) {
    rateOther = r15;
    rateSpecial = r15;
  } else if (cleanOther <= t5cr || regime === 'NEW') {
    rateOther = r25;
    rateSpecial = AY_2026_27_RULES.surcharge.special_income_cap_rate;
  } else {
    rateOther = r37;
    rateSpecial = AY_2026_27_RULES.surcharge.special_income_cap_rate;
  }

  const grossSurcharge = round2(taxNonDiv * rateOther + (taxDividend + specialCgTax) * rateSpecial);

  return {
    normalSlabTax,
    taxNonDiv,
    taxDividend,
    unexhaustedBelUsed,
    adj111a,
    adj112,
    adj112a,
    taxable112a,
    tax111a,
    tax112,
    tax112a,
    specialCgTax,
    taxBeforeRebate,
    rebate87a,
    rebate87aMarginalRelief,
    taxAfterRebate,
    rateOther,
    rateSpecial,
    grossSurcharge,
  };
}

function reduceBucketsByExcess(
  excess: number,
  otherNormal: number,
  divIncome: number,
  s111a: number,
  l112: number,
  l112aGross: number
): [number, number, number, number, number] {
  let rem = round2(Math.max(0, excess));
  const take = (val: number): number => {
    const cut = round2(Math.min(rem, val));
    rem = round2(rem - cut);
    return round2(val - cut);
  };
  const o = take(otherNormal);
  const d = take(divIncome);
  const s = take(s111a);
  const l2 = take(l112);
  const la = take(l112aGross);
  return [o, d, s, l2, la];
}

export function computeRegimeTax(input: RegimeTaxInput): RegimeTaxComputation {
  const isNew = input.regime === 'NEW';
  const grossSalary = round2(Math.max(0, input.gross_salary_inr));
  const stdDedCap = isNew
    ? AY_2026_27_RULES.new_regime.standard_deduction_inr
    : AY_2026_27_RULES.old_regime.standard_deduction_inr;
  const standardDeduction = round2(Math.min(grossSalary, stdDedCap));
  const hraExempt = isNew ? 0 : round2(Math.max(0, input.hra_exempt_10_13a_inr));
  const ltaExempt = isNew ? 0 : round2(Math.max(0, input.lta_10_5_inr));
  const profTax = isNew ? 0 : round2(Math.max(0, input.professional_tax_inr));
  const netSalary = round2(Math.max(0, grossSalary - standardDeduction - hraExempt - ltaExempt - profTax));

  const cg = input.capital_gains;
  const scheduleOsTotal = round2(Math.max(0, input.schedule_os_total_inr));
  const normalGti = round2(Math.max(0, netSalary + scheduleOsTotal + cg.net_stcg_slab_inr));
  const specialCgTotal = round2(cg.net_stcg_111a_inr + cg.net_ltcg_112_inr + cg.net_ltcg_112a_inr);
  const grossTotalIncome = round2(normalGti + specialCgTotal);

  const npsCapApplied = input.basic_plus_da_inr > 0;
  const npsRate = isNew
    ? AY_2026_27_RULES.new_regime.nps_80ccd2_private_cap_pct
    : AY_2026_27_RULES.old_regime.nps_80ccd2_private_cap_pct;
  const rawNps = round2(Math.max(0, input.nps_80ccd2_inr));
  const sec80ccd2 = npsCapApplied ? round2(Math.min(rawNps, npsRate * input.basic_plus_da_inr)) : rawNps;

  const sec80c = isNew
    ? 0
    : round2(Math.min(Math.max(0, input.deduction_80c_inr), AY_2026_27_RULES.old_regime.cap_80c_inr));
  const sec80ccd1b = isNew
    ? 0
    : round2(Math.min(Math.max(0, input.deduction_80ccd1b_inr), AY_2026_27_RULES.old_regime.cap_80ccd1b_inr));
  const sec80d = isNew
    ? 0
    : round2(Math.min(Math.max(0, input.deduction_80d_inr), AY_2026_27_RULES.old_regime.cap_80d_under60_max_inr));
  const sec80tta = isNew
    ? 0
    : round2(Math.min(Math.max(0, input.savings_interest_inr), AY_2026_27_RULES.old_regime.cap_80tta_inr));
  const sec80g = isNew ? 0 : round2(Math.max(0, input.deduction_80g_inr));

  const rawVia = round2(sec80c + sec80ccd1b + sec80ccd2 + sec80d + sec80tta + sec80g);
  // Sec 80A(2): Chapter VI-A cannot reduce special-rate capital gains
  const allowedVia = round2(Math.min(rawVia, normalGti));

  const normalTaxableRaw = round2(Math.max(0, normalGti - allowedVia));
  const totalTaxableIncome = roundToNearest10(normalTaxableRaw + specialCgTotal);
  const normalTaxable = round2(Math.max(0, totalTaxableIncome - specialCgTotal));

  let s111a = cg.net_stcg_111a_inr;
  let l112 = cg.net_ltcg_112_inr;
  let l112aGross = cg.net_ltcg_112a_inr;
  if (specialCgTotal > totalTaxableIncome) {
    const excessRoundDown = round2(specialCgTotal - totalTaxableIncome);
    [, , s111a, l112, l112aGross] = reduceBucketsByExcess(excessRoundDown, 0, 0, s111a, l112, l112aGross);
  }

  const divInNormal = round2(Math.min(Math.max(0, input.dividend_income_inr), normalTaxable));
  const otherNormal = round2(Math.max(0, normalTaxable - divInNormal));

  const core = evalBaseTaxAndSurcharge(input.regime, otherNormal, divInNormal, s111a, l112, l112aGross);

  // Surcharge marginal relief across 50L / 1Cr / 2Cr / 5Cr thresholds
  const { t50l, t1cr, t2cr, t5cr } = AY_2026_27_RULES.surcharge.thresholds;
  const { r10, r15, r25, r37 } = AY_2026_27_RULES.surcharge.rates;
  let surchargeMarginalRelief = 0;

  if (core.rateOther > 0) {
    let thresholdEval: CoreTaxEval | null = null;
    let excess = 0;

    if (core.rateOther === r10 && totalTaxableIncome > t50l) {
      excess = round2(totalTaxableIncome - t50l);
      const [to, td, ts, tl2, tla] = reduceBucketsByExcess(excess, otherNormal, divInNormal, s111a, l112, l112aGross);
      thresholdEval = evalBaseTaxAndSurcharge(input.regime, to, td, ts, tl2, tla);
    } else if (core.rateOther === r15 && totalTaxableIncome > t1cr && totalTaxableIncome <= t2cr) {
      excess = round2(totalTaxableIncome - t1cr);
      const [to, td, ts, tl2, tla] = reduceBucketsByExcess(excess, otherNormal, divInNormal, s111a, l112, l112aGross);
      thresholdEval = evalBaseTaxAndSurcharge(input.regime, to, td, ts, tl2, tla);
    } else if (core.rateOther === r25 && otherNormal > t2cr) {
      excess = round2(otherNormal - t2cr);
      thresholdEval = evalBaseTaxAndSurcharge(input.regime, t2cr, divInNormal, s111a, l112, l112aGross);
    } else if (core.rateOther === r37 && otherNormal > t5cr) {
      excess = round2(otherNormal - t5cr);
      thresholdEval = evalBaseTaxAndSurcharge(input.regime, t5cr, divInNormal, s111a, l112, l112aGross);
    }

    if (thresholdEval) {
      const maxAllowed = round2(thresholdEval.taxAfterRebate + thresholdEval.grossSurcharge + excess);
      surchargeMarginalRelief = round2(
        Math.max(0, core.taxAfterRebate + core.grossSurcharge - maxAllowed)
      );
    }
  }

  const surchargeNet = round2(Math.max(0, core.grossSurcharge - surchargeMarginalRelief));
  const cess = round2((core.taxAfterRebate + surchargeNet) * AY_2026_27_RULES.cess_rate);
  const totalTaxLiability = round2(core.taxAfterRebate + surchargeNet + cess);
  const taxesPaid = round2(Math.max(0, input.total_taxes_paid_inr));
  const netTaxPayable = roundToNearest10(totalTaxLiability - taxesPaid);

  return {
    regime: input.regime,
    gross_salary_inr: grossSalary,
    standard_deduction_inr: standardDeduction,
    hra_exempt_inr: hraExempt,
    lta_exempt_inr: ltaExempt,
    professional_tax_inr: profTax,
    net_salary_inr: netSalary,
    schedule_os_total_inr: scheduleOsTotal,
    normal_gti_inr: normalGti,
    special_cg_total_inr: specialCgTotal,
    gross_total_income_inr: grossTotalIncome,
    chapter_via: {
      sec_80c_inr: sec80c,
      sec_80ccd1b_inr: sec80ccd1b,
      sec_80ccd2_inr: sec80ccd2,
      sec_80d_inr: sec80d,
      sec_80tta_inr: sec80tta,
      sec_80g_inr: sec80g,
      total_raw_inr: rawVia,
      total_allowed_inr: allowedVia,
    },
    normal_taxable_inr: normalTaxable,
    total_taxable_income_inr: totalTaxableIncome,
    unexhausted_bel_used_inr: core.unexhaustedBelUsed,
    adjusted_stcg_111a_inr: core.adj111a,
    adjusted_ltcg_112_inr: core.adj112,
    adjusted_ltcg_112a_inr: core.adj112a,
    taxable_ltcg_112a_inr: core.taxable112a,
    normal_slab_tax_inr: core.normalSlabTax,
    tax_stcg_111a_inr: core.tax111a,
    tax_ltcg_112_inr: core.tax112,
    tax_ltcg_112a_inr: core.tax112a,
    special_cg_tax_inr: core.specialCgTax,
    tax_before_rebate_inr: core.taxBeforeRebate,
    rebate_87a_inr: core.rebate87a,
    rebate_87a_marginal_relief_inr: core.rebate87aMarginalRelief,
    tax_after_rebate_inr: core.taxAfterRebate,
    surcharge_rate_normal: core.rateOther,
    surcharge_rate_special: core.rateSpecial,
    surcharge_gross_inr: core.grossSurcharge,
    surcharge_marginal_relief_inr: surchargeMarginalRelief,
    surcharge_net_inr: surchargeNet,
    cess_inr: cess,
    total_tax_liability_inr: totalTaxLiability,
    total_taxes_paid_inr: taxesPaid,
    net_tax_payable_inr: netTaxPayable,
    nps_80ccd2_cap_applied: npsCapApplied,
  };
}

export interface ScheduleALInput {
  immovable_property_cost_inr: number;
  bank_deposits_inr: number;
  shares_and_securities_cost_inr: number;
  insurance_and_loans_inr: number;
  cash_in_hand_inr: number;
  jewellery_vehicles_other_cost_inr: number;
  liabilities_inr: number;
  confirmed_by_user: boolean;
}

export function createEmptyScheduleALInput(): ScheduleALInput {
  return {
    immovable_property_cost_inr: 0,
    bank_deposits_inr: 0,
    shares_and_securities_cost_inr: 0,
    insurance_and_loans_inr: 0,
    cash_in_hand_inr: 0,
    jewellery_vehicles_other_cost_inr: 0,
    liabilities_inr: 0,
    confirmed_by_user: false,
  };
}

export interface ScheduleALResult {
  applicable: boolean;
  threshold_inr: number;
  as_of_date: '2026-03-31';
  immovable_property_cost_inr: number;
  bank_deposits_inr: number;
  shares_and_securities_cost_inr: number;
  insurance_and_loans_inr: number;
  cash_in_hand_inr: number;
  jewellery_vehicles_other_cost_inr: number;
  total_movable_assets_inr: number;
  total_assets_cost_inr: number;
  liabilities_inr: number;
  net_assets_inr: number;
  confirmed_by_user: boolean;
  missing_prompts: string[];
}

export function computeScheduleAL(input: ScheduleALInput, totalTaxableIncome: number): ScheduleALResult {
  const threshold = AY_2026_27_RULES.surcharge.schedule_al_threshold_inr;
  const applicable = totalTaxableIncome > threshold;

  const immovable = round2(Math.max(0, input.immovable_property_cost_inr));
  const bank = round2(Math.max(0, input.bank_deposits_inr));
  const shares = round2(Math.max(0, input.shares_and_securities_cost_inr));
  const insurance = round2(Math.max(0, input.insurance_and_loans_inr));
  const cash = round2(Math.max(0, input.cash_in_hand_inr));
  const jewellery = round2(Math.max(0, input.jewellery_vehicles_other_cost_inr));
  const liabilities = round2(Math.max(0, input.liabilities_inr));

  const totalMovable = round2(bank + shares + insurance + cash + jewellery);
  const totalAssets = round2(immovable + totalMovable);
  const netAssets = round2(totalAssets - liabilities);

  const missingPrompts: string[] = [];
  if (applicable && !input.confirmed_by_user) {
    missingPrompts.push(
      'Confirm immovable property at acquisition cost as of 31 Mar 2026 (enter ₹0 if none).',
      'Confirm total bank balances and FD/RD deposits as of 31 Mar 2026.',
      'Confirm shares, mutual funds, and US equity holdings at cost (not market value) as of 31 Mar 2026.',
      'Confirm cash in hand, jewellery, bullion, vehicles, and art/antiques at cost.',
      'Confirm any loans/liabilities directly related to the above assets.'
    );
  }

  return {
    applicable,
    threshold_inr: threshold,
    as_of_date: '2026-03-31',
    immovable_property_cost_inr: immovable,
    bank_deposits_inr: bank,
    shares_and_securities_cost_inr: shares,
    insurance_and_loans_inr: insurance,
    cash_in_hand_inr: cash,
    jewellery_vehicles_other_cost_inr: jewellery,
    total_movable_assets_inr: totalMovable,
    total_assets_cost_inr: totalAssets,
    liabilities_inr: liabilities,
    net_assets_inr: netAssets,
    confirmed_by_user: input.confirmed_by_user,
    missing_prompts: missingPrompts,
  };
}
