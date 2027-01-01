import type { AgentAResult } from '../agents/agentA.js';
import type { FilingWindow } from '../models/common.js';
import type { DiscrepancyReport } from '../reconcile/discrepancies.js';
import { AY_2026_27_RULES, AY_2026_27_RULE_SHA256 } from '../rules/ay_2026_27/constants.js';
import { sha256Hex } from '../utils/hash.js';
import type { Gate0SignOff } from './gate0.js';
import type { Gate1SignOff, Gate1StreamSelection } from './gate1.js';

export type ScheduleCode =
  | 'SCHEDULE_S'
  | 'SCHEDULE_OS'
  | 'SCHEDULE_CG'
  | 'SCHEDULE_112A'
  | 'SCHEDULE_CFL'
  | 'SCHEDULE_VIA'
  | 'SCHEDULE_FA'
  | 'SCHEDULE_FSI'
  | 'SCHEDULE_TR'
  | 'FORM_67'
  | 'SCHEDULE_AL'
  | 'SCHEDULE_EI'
  | 'SCHEDULE_TDS1'
  | 'SCHEDULE_TDS2'
  | 'SCHEDULE_TCS'
  | 'SCHEDULE_IT';

export type ScheduleCompleteness =
  | 'POPULATED'
  | 'REQUIRES_INPUT'
  | 'PENDING_PHASE_5'
  | 'NOT_APPLICABLE';

export interface ScheduleStatusItem {
  code: ScheduleCode;
  label: string;
  applicable: boolean;
  completeness: ScheduleCompleteness;
  reason: string;
  rule_ref: string;
}

export type Gate2Status =
  | 'LOCKED_BY_GATE_0'
  | 'LOCKED_BY_GATE_1'
  | 'HARD_STOP'
  | 'FROZEN_WITH_WARNINGS'
  | 'FROZEN';

export interface Gate2SignOff {
  gate: 'GATE_2';
  assessment_year: 'AY_2026_27';
  rule_package_version: string;
  effective_date: string;
  rule_package_sha256: string;
  canonical_data_sha256: string;
  applicable_schedule_count: number;
  has_warnings: boolean;
}

export interface Gate2Evaluation {
  status: Gate2Status;
  rule_package_version: string;
  effective_date: string;
  rule_package_sha256: string;
  canonical_data_sha256: string;
  schedules: ScheduleStatusItem[];
  blocking_reasons: string[];
  warnings: string[];
  revised_return_old_regime_warning: string | null;
  signOff: Gate2SignOff | null;
}

export interface Gate2Input {
  gate0SignOff: Gate0SignOff | null;
  gate1SignOff: Gate1SignOff | null;
  gate1Selection: Gate1StreamSelection;
  discrepancyReport: DiscrepancyReport;
  agentAResult: AgentAResult | null;
  filingWindow: FilingWindow;
}

export function evaluateGate2(input: Gate2Input): Gate2Evaluation {
  const { gate0SignOff, gate1SignOff, gate1Selection, discrepancyReport, agentAResult, filingWindow } =
    input;
  const toggles = gate1Selection.toggles;
  const hasUsEquity = toggles.has_us_equity === 'yes';
  const hasEquityOrMf =
    toggles.has_indian_listed_equities === 'yes' ||
    toggles.has_indian_mutual_funds === 'yes' ||
    hasUsEquity ||
    Boolean(
      agentAResult &&
        (agentAResult.capital_gains.raw_stcg_111a_inr !== 0 ||
          agentAResult.capital_gains.raw_ltcg_112a_inr !== 0 ||
          agentAResult.capital_gains.raw_stcg_slab_inr !== 0 ||
          agentAResult.capital_gains.raw_ltcg_112_inr !== 0)
    );
  const has112a =
    toggles.has_indian_listed_equities === 'yes' ||
    toggles.has_indian_mutual_funds === 'yes' ||
    Boolean(agentAResult && agentAResult.capital_gains.raw_ltcg_112a_inr !== 0);
  const hasCfl =
    toggles.has_prior_year_capital_losses === 'yes' ||
    Boolean(
      agentAResult &&
        (agentAResult.capital_gains.cfl_carry_forward_rows.length > 0 ||
          agentAResult.capital_gains.bfla_stcl_absorbed_inr > 0 ||
          agentAResult.capital_gains.bfla_ltcl_absorbed_inr > 0)
    );
  const alApplicable = Boolean(agentAResult?.schedule_al.applicable);
  const tcsApplicable = Boolean(hasUsEquity || (agentAResult && agentAResult.taxes_paid.tcs_inr > 0));
  const hasOs =
    toggles.has_bank_interest_or_dividends === 'yes' ||
    hasUsEquity ||
    Boolean(agentAResult && agentAResult.schedule_os.total_os_inr > 0);
  const hasVia =
    Boolean(
      agentAResult &&
        (agentAResult.new_regime.chapter_via.total_allowed_inr > 0 ||
          agentAResult.old_regime.chapter_via.total_allowed_inr > 0)
    ) || toggles.has_corporate_nps === 'yes';

  const schedules: ScheduleStatusItem[] = [
    {
      code: 'SCHEDULE_S',
      label: 'Schedule S (Salary & Perquisites)',
      applicable: true,
      completeness:
        agentAResult && agentAResult.schedule_s.gross_salary_inr > 0 ? 'POPULATED' : 'REQUIRES_INPUT',
      reason: 'Core salaried ITR-2 lane (Form 16 + simple HRA u/s 10(13A)).',
      rule_ref: 'Sec 15–17, Sec 10(13A)',
    },
    {
      code: 'SCHEDULE_OS',
      label: 'Schedule OS (Interest & Dividends)',
      applicable: hasOs,
      completeness: !hasOs
        ? 'NOT_APPLICABLE'
        : agentAResult && agentAResult.schedule_os.total_os_inr > 0
          ? 'POPULATED'
          : 'REQUIRES_INPUT',
      reason: hasOs ? 'Savings/FD/RD interest and quarterly dividends.' : 'Negative declaration active.',
      rule_ref: 'Sec 56(2), Sec 234C Q1–Q5',
    },
    {
      code: 'SCHEDULE_CG',
      label: 'Schedule CG (Capital Gains)',
      applicable: hasEquityOrMf,
      completeness: !hasEquityOrMf
        ? 'NOT_APPLICABLE'
        : hasUsEquity
          ? 'PENDING_PHASE_5'
          : 'POPULATED',
      reason: hasUsEquity
        ? 'Indian CG ready; US equity CG & RSU cost-basis check arrive in Phase 5.'
        : hasEquityOrMf
          ? 'Sourced from broker Tax P&L / MFCentral.'
          : 'No capital gains activity declared.',
      rule_ref: 'Sec 45–55, 111A, 112, 112A',
    },
    {
      code: 'SCHEDULE_112A',
      label: 'Schedule 112A (Listed Equity LTCG)',
      applicable: has112a,
      completeness: has112a ? 'POPULATED' : 'NOT_APPLICABLE',
      reason: has112a ? 'Tracks ₹1.25L annual exemption & 31 Jan 2018 grandfathering.' : 'Not triggered.',
      rule_ref: 'Sec 112A',
    },
    {
      code: 'SCHEDULE_CFL',
      label: 'Schedule CFL (CYLA / BFLA / Loss CF)',
      applicable: hasCfl,
      completeness: hasCfl ? 'POPULATED' : 'NOT_APPLICABLE',
      reason: hasCfl
        ? 'Prior-year loss set-off & carry-forward computed (8-AY expiry enforced).'
        : 'No prior-year or unabsorbed losses.',
      rule_ref: 'Sec 70(2)/(3), Sec 74',
    },
    {
      code: 'SCHEDULE_VIA',
      label: 'Schedule VI-A (Deductions)',
      applicable: hasVia,
      completeness: hasVia ? 'POPULATED' : 'NOT_APPLICABLE',
      reason: hasVia
        ? 'Regime-aware: 80CCD(2) in New & Old; 80C/80D/80TTA/80CCD(1B)/80G in Old only.'
        : 'No Chapter VI-A claims active.',
      rule_ref: 'Sec 80A(2), 80C, 80CCD(2), 80D, 80TTA',
    },
    {
      code: 'SCHEDULE_FA',
      label: 'Schedule FA (CY 2025 Tables A2/A3)',
      applicable: hasUsEquity,
      completeness: hasUsEquity ? 'PENDING_PHASE_5' : 'NOT_APPLICABLE',
      reason: hasUsEquity
        ? 'US brokerage & equity disclosures for CY 2025 arrive in Phase 5.'
        : 'No foreign assets declared.',
      rule_ref: 'Black Money Act / ITR-2 FA A2–A3',
    },
    {
      code: 'SCHEDULE_FSI',
      label: 'Schedule FSI (Foreign Source Income)',
      applicable: hasUsEquity,
      completeness: hasUsEquity ? 'PENDING_PHASE_5' : 'NOT_APPLICABLE',
      reason: hasUsEquity ? 'US dividend / capital gains INR trace arrives in Phase 5.' : 'Not triggered.',
      rule_ref: 'Sec 90, Rule 115',
    },
    {
      code: 'SCHEDULE_TR',
      label: 'Schedule TR (Tax Relief Summary)',
      applicable: hasUsEquity,
      completeness: hasUsEquity ? 'PENDING_PHASE_5' : 'NOT_APPLICABLE',
      reason: hasUsEquity ? 'Summarizes India–US DTAA credit from Form 67 in Phase 5.' : 'Not triggered.',
      rule_ref: 'Sec 90, India–US DTAA',
    },
    {
      code: 'FORM_67',
      label: 'Form 67 (Foreign Tax Credit Card)',
      applicable: hasUsEquity,
      completeness: hasUsEquity ? 'PENDING_PHASE_5' : 'NOT_APPLICABLE',
      reason: hasUsEquity
        ? 'Ready-to-file Form 67 worksheet generation arrives in Phase 5.'
        : 'Not triggered.',
      rule_ref: 'Rule 128',
    },
    {
      code: 'SCHEDULE_AL',
      label: 'Schedule AL (Assets & Liabilities > ₹1 Cr)',
      applicable: alApplicable,
      completeness: !alApplicable
        ? 'NOT_APPLICABLE'
        : agentAResult?.schedule_al.confirmed_by_user
          ? 'POPULATED'
          : 'REQUIRES_INPUT',
      reason: alApplicable
        ? 'Mandatory at cost as of 31 Mar 2026 when Total Taxable Income > ₹1 Crore (CBDT Notification No. 46/2026).'
        : 'Total taxable income is ₹1 Crore or below (Surcharge still applies > ₹50 Lakh).',
      rule_ref: 'ITR-2 Schedule AL (Notification No. 46/2026)',
    },
    {
      code: 'SCHEDULE_EI',
      label: 'Schedule EI (Exempt Income — Optional)',
      applicable: true,
      completeness: 'REQUIRES_INPUT',
      reason: 'Report PPF/exempt EPF interest, agri income ≤ ₹5,000, or exempt gratuity/leave encashment if any.',
      rule_ref: 'Sec 10',
    },
    {
      code: 'SCHEDULE_TDS1',
      label: 'Schedule TDS1 (Salary TDS u/s 192)',
      applicable: true,
      completeness:
        agentAResult && agentAResult.taxes_paid.tds1_salary_inr > 0 ? 'POPULATED' : 'REQUIRES_INPUT',
      reason: 'Consolidated employer TDS across Form 16s / AIS / Form 26AS.',
      rule_ref: 'Sec 192',
    },
    {
      code: 'SCHEDULE_TDS2',
      label: 'Schedule TDS2 (Non-Salary TDS)',
      applicable: hasOs,
      completeness: !hasOs ? 'NOT_APPLICABLE' : 'POPULATED',
      reason: hasOs ? 'Bank interest & dividend TDS credits (reconcile against Form 26AS).' : 'Not triggered.',
      rule_ref: 'Sec 194 / 194A',
    },
    {
      code: 'SCHEDULE_TCS',
      label: 'Schedule TCS (LRS / Travel / Car TCS)',
      applicable: tcsApplicable,
      completeness: !tcsApplicable
        ? 'NOT_APPLICABLE'
        : agentAResult && agentAResult.taxes_paid.tcs_inr > 0
          ? 'POPULATED'
          : 'REQUIRES_INPUT',
      reason: tcsApplicable
        ? 'Refundable TCS credits (e.g., 20% LRS remittance > ₹10L, overseas tour packages, car > ₹10L) verified via Form 26AS.'
        : 'No US remittance or TCS activity declared.',
      rule_ref: 'Sec 206C(1G)/(1F) — LRS > ₹10L / Car / Travel',
    },
    {
      code: 'SCHEDULE_IT',
      label: 'Schedule IT (Advance & Self-Assessment Tax)',
      applicable: Boolean(
        agentAResult &&
          (agentAResult.taxes_paid.advance_tax_inr > 0 ||
            agentAResult.taxes_paid.self_assessment_tax_inr > 0 ||
            agentAResult.taxes_paid.sec_234b_risk)
      ),
      completeness:
        agentAResult &&
        (agentAResult.taxes_paid.advance_tax_inr > 0 ||
          agentAResult.taxes_paid.self_assessment_tax_inr > 0)
          ? 'POPULATED'
          : 'REQUIRES_INPUT',
      reason: 'Advance tax & self-assessment challans (check Sec 234B/234C).',
      rule_ref: 'Sec 208, 234B, 234C',
    },
  ];

  const blockingReasons: string[] = [];
  const warnings: string[] = [];

  if (!gate0SignOff) {
    blockingReasons.push('Gate 0 eligibility check must pass before rules can be frozen.');
  }
  if (!gate1SignOff) {
    blockingReasons.push('Gate 1 document checklist must be Ready before rules can be frozen.');
  }
  if (discrepancyReport.counts.hard_stop > 0) {
    blockingReasons.push(
      `${discrepancyReport.counts.hard_stop} Phase 3 Hard Stop issue(s) detected — resolve or refer to a CA before proceeding.`
    );
  }
  if (discrepancyReport.counts.red > 0) {
    warnings.push(
      `${discrepancyReport.counts.red} Red cross-source discrepancy issue(s) open — review tax estimates with caution and fix before Gate 3.`
    );
  }
  if (alApplicable && !agentAResult?.schedule_al.confirmed_by_user) {
    warnings.push('Schedule AL is applicable (> ₹1 Crore) — confirm static asset/liability items below.');
  }
  if (hasUsEquity) {
    warnings.push(
      'US equity lane is enabled — Schedule FA, FSI, TR, and ready-to-file Form 67 generation will complete in Phase 5.'
    );
  }

  let status: Gate2Status;
  if (!gate0SignOff) {
    status = 'LOCKED_BY_GATE_0';
  } else if (!gate1SignOff) {
    status = 'LOCKED_BY_GATE_1';
  } else if (discrepancyReport.counts.hard_stop > 0) {
    status = 'HARD_STOP';
  } else if (discrepancyReport.counts.red > 0) {
    status = 'FROZEN_WITH_WARNINGS';
  } else {
    status = 'FROZEN';
  }

  const canonicalDataPayload = JSON.stringify({
    gate0_sha256: gate0SignOff?.answers_sha256 ?? null,
    gate1_sha256: gate1SignOff?.document_index_sha256 ?? null,
    rule_package_sha256: AY_2026_27_RULE_SHA256,
    filing_window: filingWindow,
    selection: gate1Selection,
    agent_a_summary: agentAResult
      ? {
          recommended_regime: agentAResult.comparison.recommended_regime,
          new_total_tax: agentAResult.new_regime.total_tax_liability_inr,
          old_total_tax: agentAResult.old_regime.total_tax_liability_inr,
          new_ti: agentAResult.new_regime.total_taxable_income_inr,
          old_ti: agentAResult.old_regime.total_taxable_income_inr,
          taxes_paid: agentAResult.taxes_paid.total_taxes_paid_inr,
          al_net: agentAResult.schedule_al.net_assets_inr,
          al_confirmed: agentAResult.schedule_al.confirmed_by_user,
        }
      : null,
  });
  const canonicalDataSha256 = sha256Hex(canonicalDataPayload);

  const revisedReturnOldRegimeWarning =
    filingWindow === 'REVISED_139_5_BEFORE_DEC_31_2026'
      ? 'Revised return u/s 139(5): Switching from New to Old Tax Regime is allowed only if the original return was filed timely u/s 139(1).'
      : null;

  let signOff: Gate2SignOff | null = null;
  if (status === 'FROZEN' || status === 'FROZEN_WITH_WARNINGS') {
    signOff = {
      gate: 'GATE_2',
      assessment_year: 'AY_2026_27',
      rule_package_version: AY_2026_27_RULES.rule_package_version,
      effective_date: AY_2026_27_RULES.effective_date,
      rule_package_sha256: AY_2026_27_RULE_SHA256,
      canonical_data_sha256: canonicalDataSha256,
      applicable_schedule_count: schedules.filter((s) => s.applicable).length,
      has_warnings: status === 'FROZEN_WITH_WARNINGS',
    };
  }

  return {
    status,
    rule_package_version: AY_2026_27_RULES.rule_package_version,
    effective_date: AY_2026_27_RULES.effective_date,
    rule_package_sha256: AY_2026_27_RULE_SHA256,
    canonical_data_sha256: canonicalDataSha256,
    schedules,
    blocking_reasons: blockingReasons,
    warnings,
    revised_return_old_regime_warning: revisedReturnOldRegimeWarning,
    signOff,
  };
}
