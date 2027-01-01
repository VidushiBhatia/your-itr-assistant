import type { DocId, FilingWindow } from '../models/common.js';
import type { ParsedAisSummary } from '../parsers/ais.js';
import {
  createEmptyDividendQuarters,
  type DividendQuarterTotals,
  type ParsedBankSummary,
} from '../parsers/bankInterest.js';
import type { ParsedBrokerTaxPnl } from '../parsers/brokerTaxPnl.js';
import { round2 } from '../parsers/csv.js';
import type { ConsolidatedForm16Summary } from '../parsers/form16.js';
import type { ParsedMfCentralSummary } from '../parsers/mfcentral.js';
import type { ParsedPriorItrCfl } from '../parsers/priorItrCfl.js';
import {
  computeCapitalGainsAndCfl,
  computeRegimeTax,
  computeScheduleAL,
  computeSimpleHra,
  createEmptyScheduleALInput,
  type CapitalGainsCflResult,
  type HraComputationResult,
  type RegimeTaxComputation,
  type ScheduleALInput,
  type ScheduleALResult,
  type TaxRegime,
} from '../rules/ay_2026_27/calculators.js';
import { AY_2026_27_RULES, AY_2026_27_RULE_SHA256 } from '../rules/ay_2026_27/constants.js';

export interface TaxEngineUserInputs {
  basic_plus_da_inr: number;
  hra_received_inr: number;
  rent_paid_inr: number;
  is_metro: boolean;
  lta_10_5_inr: number;
  deduction_80ccd1b_inr: number;
  deduction_80g_inr: number;
  tcs_paid_inr: number;
  advance_tax_paid_inr: number;
  self_assessment_tax_paid_inr: number;
  schedule_al: ScheduleALInput;
}

export function createDefaultTaxEngineUserInputs(): TaxEngineUserInputs {
  return {
    basic_plus_da_inr: 0,
    hra_received_inr: 0,
    rent_paid_inr: 0,
    is_metro: true,
    lta_10_5_inr: 0,
    deduction_80ccd1b_inr: 0,
    deduction_80g_inr: 0,
    tcs_paid_inr: 0,
    advance_tax_paid_inr: 0,
    self_assessment_tax_paid_inr: 0,
    schedule_al: createEmptyScheduleALInput(),
  };
}

export interface AgentAInput {
  filingWindow: FilingWindow;
  ais?: ParsedAisSummary | null;
  form16?: ConsolidatedForm16Summary | null;
  bank?: ParsedBankSummary | null;
  brokerTaxPnl?: ParsedBrokerTaxPnl | null;
  mfCentral?: ParsedMfCentralSummary | null;
  priorCfl?: ParsedPriorItrCfl | null;
  userInputs: TaxEngineUserInputs;
}

export interface AgentAScheduleS {
  gross_salary_inr: number;
  perquisites_17_2_inr: number;
  professional_tax_inr: number;
  nps_80ccd2_inr: number;
  deduction_80c_inr: number;
  deduction_80d_inr: number;
  simple_hra: HraComputationResult;
  doc_ids: DocId[];
}

export interface AgentAScheduleOs {
  savings_interest_inr: number;
  fd_rd_interest_inr: number;
  indian_dividend_inr: number;
  us_dividend_inr: number;
  total_os_inr: number;
  dividend_quarters: DividendQuarterTotals;
  doc_ids: DocId[];
}

export interface AgentATaxesPaid {
  tds1_salary_inr: number;
  tds2_other_inr: number;
  tcs_inr: number;
  advance_tax_inr: number;
  self_assessment_tax_inr: number;
  total_taxes_paid_inr: number;
  assessed_minus_tds_inr: number;
  sec_234b_risk: boolean;
  sec_234c_risk: boolean;
  doc_ids: DocId[];
}

export interface RegimeComparisonSummary {
  recommended_regime: TaxRegime;
  tax_savings_inr: number;
  reason: string;
  revised_return_old_regime_caution: boolean;
}

export interface AgentAResult {
  rule_package_version: string;
  effective_date: string;
  rule_package_sha256: string;
  schedule_s: AgentAScheduleS;
  schedule_os: AgentAScheduleOs;
  capital_gains: CapitalGainsCflResult;
  new_regime: RegimeTaxComputation;
  old_regime: RegimeTaxComputation;
  comparison: RegimeComparisonSummary;
  schedule_al: ScheduleALResult;
  schedule_al_triggered_under_new: boolean;
  schedule_al_triggered_under_old: boolean;
  taxes_paid: AgentATaxesPaid;
  advisories: string[];
}

export function runAgentA(input: AgentAInput): AgentAResult {
  const { ais, form16, bank, brokerTaxPnl, mfCentral, priorCfl, userInputs, filingWindow } = input;

  // Schedule S canonical aggregation
  const grossSalary = round2(form16?.gross_salary_inr ?? ais?.salary_inr ?? 0);
  const perquisites17_2 = round2(form16?.perquisites_17_2_inr ?? 0);
  const form16Hra = round2(form16?.hra_exempt_10_13a_inr ?? 0);
  const simpleHra = computeSimpleHra({
    basic_plus_da_inr: userInputs.basic_plus_da_inr,
    hra_received_inr: userInputs.hra_received_inr,
    rent_paid_inr: userInputs.rent_paid_inr,
    is_metro: userInputs.is_metro,
    form16_hra_fallback_inr: form16Hra,
  });
  const profTax = round2(form16?.professional_tax_inr ?? 0);
  const nps80ccd2 = round2(form16?.nps_80ccd2_inr ?? 0);
  const sec80c = round2(form16?.deduction_80c_inr ?? 0);
  const sec80d = round2(form16?.deduction_80d_inr ?? 0);
  const salaryDocIds: DocId[] = form16?.doc_ids ?? (ais ? [ais.doc_id] : []);

  // Schedule OS canonical aggregation
  const savingsInt = round2(bank?.savings_interest_inr ?? ais?.savings_interest_inr ?? 0);
  const fdRdInt = round2(bank?.fd_rd_interest_inr ?? ais?.fd_interest_inr ?? 0);
  const hasDivSource = Boolean(bank || brokerTaxPnl || mfCentral);
  const indianDiv = hasDivSource
    ? round2(
        (bank?.indian_dividend_inr ?? 0) +
          (brokerTaxPnl?.equity_dividend_inr ?? 0) +
          (mfCentral?.dividend_inr ?? 0)
      )
    : round2(ais?.indian_dividend_inr ?? 0);
  const usDiv = 0; // Populated in Phase 5
  const totalOs = round2(savingsInt + fdRdInt + indianDiv + usDiv);
  const osDocIds: DocId[] = [
    ...(bank?.doc_ids ?? []),
    ...(brokerTaxPnl?.doc_ids ?? []),
    ...(mfCentral?.doc_ids ?? []),
    ...(!hasDivSource && ais ? [ais.doc_id] : []),
  ];

  // Schedule CG / 112A / CYLA / BFLA / CFL
  const capitalGains = computeCapitalGainsAndCfl({
    brokerTaxPnl,
    mfCentral,
    priorCfl,
  });

  // Taxes paid
  const tds1Salary = round2(form16?.tds_deducted_inr ?? ais?.salary_tds_inr ?? 0);
  const tds2FromStatements = round2((bank?.tds_inr ?? 0) + (mfCentral?.tds_inr ?? 0));
  const tds2FromAis = round2((ais?.dividend_tds_inr ?? 0) + (ais?.other_tds_inr ?? 0));
  const tds2Other = round2(Math.max(tds2FromStatements, tds2FromAis));
  const tcsPaid = round2(Math.max(0, userInputs.tcs_paid_inr));
  const advTax = round2(Math.max(0, userInputs.advance_tax_paid_inr));
  const selfAssTax = round2(Math.max(0, userInputs.self_assessment_tax_paid_inr));
  const totalTaxesPaid = round2(tds1Salary + tds2Other + tcsPaid + advTax + selfAssTax);
  const taxDocIds: DocId[] = [
    ...(form16?.doc_ids ?? []),
    ...(ais ? [ais.doc_id] : []),
    ...(bank?.doc_ids ?? []),
    ...(mfCentral?.doc_ids ?? []),
  ];

  const baseRegimeInput = {
    gross_salary_inr: grossSalary,
    basic_plus_da_inr: userInputs.basic_plus_da_inr,
    hra_exempt_10_13a_inr: simpleHra.exempt_hra_inr,
    lta_10_5_inr: userInputs.lta_10_5_inr,
    professional_tax_inr: profTax,
    schedule_os_total_inr: totalOs,
    savings_interest_inr: savingsInt,
    dividend_income_inr: round2(indianDiv + usDiv),
    capital_gains: capitalGains,
    nps_80ccd2_inr: nps80ccd2,
    deduction_80c_inr: sec80c,
    deduction_80ccd1b_inr: userInputs.deduction_80ccd1b_inr,
    deduction_80d_inr: sec80d,
    deduction_80g_inr: userInputs.deduction_80g_inr,
    total_taxes_paid_inr: totalTaxesPaid,
  };

  const newRegime = computeRegimeTax({ ...baseRegimeInput, regime: 'NEW' });
  const oldRegime = computeRegimeTax({ ...baseRegimeInput, regime: 'OLD' });

  const recommendedRegime: TaxRegime =
    oldRegime.total_tax_liability_inr < newRegime.total_tax_liability_inr ? 'OLD' : 'NEW';
  const taxSavings = round2(Math.abs(oldRegime.total_tax_liability_inr - newRegime.total_tax_liability_inr));
  const recommended = recommendedRegime === 'OLD' ? oldRegime : newRegime;

  const revisedCaution =
    filingWindow === 'REVISED_139_5_BEFORE_DEC_31_2026' && recommendedRegime === 'OLD';

  const reason =
    taxSavings === 0
      ? 'Both regimes produce the exact same total tax liability; default New Tax Regime (Sec 115BAC) is recommended for simplicity.'
      : recommendedRegime === 'NEW'
        ? `New Tax Regime (Sec 115BAC) saves ₹${taxSavings.toLocaleString('en-IN')} compared to Old Regime.`
        : `Old Tax Regime saves ₹${taxSavings.toLocaleString('en-IN')} compared to New Regime (verify timely 139(1) election if revising).`;

  const scheduleAl = computeScheduleAL(userInputs.schedule_al, recommended.total_taxable_income_inr);
  const alUnderNew =
    newRegime.total_taxable_income_inr > AY_2026_27_RULES.surcharge.schedule_al_threshold_inr;
  const alUnderOld =
    oldRegime.total_taxable_income_inr > AY_2026_27_RULES.surcharge.schedule_al_threshold_inr;

  const assessedMinusTds = round2(recommended.total_tax_liability_inr - (tds1Salary + tds2Other + tcsPaid));
  const threshold234 = AY_2026_27_RULES.advance_tax_234b_threshold_inr;
  const sec234bRisk =
    assessedMinusTds >= threshold234 &&
    advTax < round2(AY_2026_27_RULES.advance_tax_234b_ratio * assessedMinusTds);
  const sec234cRisk = assessedMinusTds >= threshold234 && advTax < assessedMinusTds;

  const advisories: string[] = [];
  if (form16?.duplicate_standard_deduction_risk) {
    advisories.push(
      'Multiple employers claimed a standard deduction in Form 16. Agent A applied the single annual cap once (₹75,000 New / ₹50,000 Old).'
    );
  }
  if (form16 && ((form16.employer_count <= 1 && profTax > 2500) || profTax > 5000)) {
    advisories.push(
      `Professional Tax u/s 16(iii) is ₹${profTax.toLocaleString('en-IN')} — verify statutory per-employee annual cap (typically ₹2,500 per state/year).`
    );
  }
  if (nps80ccd2 > 0 && userInputs.basic_plus_da_inr === 0) {
    advisories.push(
      'Corporate NPS u/s 80CCD(2) uses the Form 16 value as-is. Enter Basic + DA in optional inputs to verify the 14% (New) / 10% (Old) statutory cap.'
    );
  }
  if (grossSalary > 5000000 || nps80ccd2 >= 500000) {
    advisories.push(
      'High-earner retiral check: verify EPF Rule 9D (> ₹2.5L/yr employee EPF/VPF taxable interest in Schedule OS) and Sec 17(2)(vii)/(viia) (> ₹7.5L/yr combined employer EPF + NPS + Superannuation). Refer to a CA if Rule 3B accretion applies.'
    );
  }
  if (simpleHra.landlord_pan_required) {
    advisories.push(
      'Annual rent paid exceeds ₹1,00,000 — keep your landlord PAN ready if filing under the Old Tax Regime.'
    );
  }
  if (simpleHra.sec_194ib_rent_tds_alert) {
    advisories.push(
      'Annual rent exceeds ₹6,00,000 (> ₹50,000/month) — check Sec 194-IB 2% rent TDS compliance (Form 26QC / Form 16C).'
    );
  }
  const hasPositiveCg =
    capitalGains.net_stcg_111a_inr +
      capitalGains.net_stcg_slab_inr +
      capitalGains.net_ltcg_112_inr +
      capitalGains.net_ltcg_112a_inr >
    0;
  if (sec234bRisk || sec234cRisk) {
    advisories.push(
      `Balance tax after TDS/TCS is ₹${assessedMinusTds.toLocaleString('en-IN')} (≥ ₹10,000). Check Sec 234B/234C interest applicability on the portal before submitting.`
    );
  }
  if (sec234cRisk && hasPositiveCg) {
    advisories.push(
      'Sec 234C capital-gains waiver: fill the 5-bucket quarterly CG split (Schedule CG Table F: ≤15 Jun, 16 Jun–15 Sep, 16 Sep–15 Dec, 16 Dec–15 Mar, 16 Mar–31 Mar) on the portal.'
    );
  }
  if (scheduleAl.applicable && !scheduleAl.confirmed_by_user) {
    advisories.push(
      'Total taxable income exceeds ₹1 Crore — Schedule AL (assets & liabilities at cost as of 31 Mar 2026) is mandatory. Confirm all static items.'
    );
  }
  if (capitalGains.has_grandfathering_fmv) {
    advisories.push(
      'Pre-31 Jan 2018 grandfathering FMV rows detected in Broker Tax P&L — confirm your broker report applied FMV cost basis correctly.'
    );
  }
  if (revisedCaution) {
    advisories.push(
      'Revised return caution: Switching to Old Tax Regime u/s 139(5) is allowed only if the original return was filed on time u/s 139(1).'
    );
  }

  return {
    rule_package_version: AY_2026_27_RULES.rule_package_version,
    effective_date: AY_2026_27_RULES.effective_date,
    rule_package_sha256: AY_2026_27_RULE_SHA256,
    schedule_s: {
      gross_salary_inr: grossSalary,
      perquisites_17_2_inr: perquisites17_2,
      professional_tax_inr: profTax,
      nps_80ccd2_inr: nps80ccd2,
      deduction_80c_inr: sec80c,
      deduction_80d_inr: sec80d,
      simple_hra: simpleHra,
      doc_ids: Array.from(new Set(salaryDocIds)),
    },
    schedule_os: {
      savings_interest_inr: savingsInt,
      fd_rd_interest_inr: fdRdInt,
      indian_dividend_inr: indianDiv,
      us_dividend_inr: usDiv,
      total_os_inr: totalOs,
      dividend_quarters: bank?.dividend_quarters ?? createEmptyDividendQuarters(),
      doc_ids: Array.from(new Set(osDocIds)),
    },
    capital_gains: capitalGains,
    new_regime: newRegime,
    old_regime: oldRegime,
    comparison: {
      recommended_regime: recommendedRegime,
      tax_savings_inr: taxSavings,
      reason,
      revised_return_old_regime_caution: revisedCaution,
    },
    schedule_al: scheduleAl,
    schedule_al_triggered_under_new: alUnderNew,
    schedule_al_triggered_under_old: alUnderOld,
    taxes_paid: {
      tds1_salary_inr: tds1Salary,
      tds2_other_inr: tds2Other,
      tcs_inr: tcsPaid,
      advance_tax_inr: advTax,
      self_assessment_tax_inr: selfAssTax,
      total_taxes_paid_inr: totalTaxesPaid,
      assessed_minus_tds_inr: assessedMinusTds,
      sec_234b_risk: sec234bRisk,
      sec_234c_risk: sec234cRisk,
      doc_ids: Array.from(new Set(taxDocIds)),
    },
    advisories,
  };
}
