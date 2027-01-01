import type { NegativeDeclaration } from '../gates/gate1.js';
import type { AuditSeverity, DocId } from '../models/common.js';
import type { ParsedAisSummary } from '../parsers/ais.js';
import type { ParsedBankSummary } from '../parsers/bankInterest.js';
import type { ParsedBrokerTaxPnl } from '../parsers/brokerTaxPnl.js';
import { formatInr, round2 } from '../parsers/csv.js';
import type { ConsolidatedForm16Summary } from '../parsers/form16.js';
import type { ParsedMfCentralSummary } from '../parsers/mfcentral.js';
import type { ParsedPriorItrCfl } from '../parsers/priorItrCfl.js';

export interface DiscrepancyItem {
  id: string;
  area: string;
  title: string;
  severity: AuditSeverity;
  source_a_label: string;
  source_a_doc_ids: DocId[];
  source_a_value_inr: number | null;
  source_b_label: string;
  source_b_doc_ids: DocId[];
  source_b_value_inr: number | null;
  delta_inr: number | null;
  ais_feedback_candidate: boolean;
  explanation: string;
  recommended_action: string;
}

export interface DiscrepancyCounts {
  green: number;
  yellow: number;
  red: number;
  hard_stop: number;
}

export interface DiscrepancyReport {
  items: DiscrepancyItem[];
  counts: DiscrepancyCounts;
  has_blocking_issues: boolean;
  tolerance_inr: number;
}

export interface CrossSourceInput {
  ais?: ParsedAisSummary | null;
  form16?: ConsolidatedForm16Summary | null;
  bank?: ParsedBankSummary | null;
  brokerTaxPnl?: ParsedBrokerTaxPnl | null;
  mfCentral?: ParsedMfCentralSummary | null;
  priorCfl?: ParsedPriorItrCfl | null;
  negativeDeclarations: NegativeDeclaration[];
  toleranceInr?: number;
}

export function runCrossSourceReconciliation(input: CrossSourceInput): DiscrepancyReport {
  const tolerance = input.toleranceInr ?? 10;
  const { ais, form16, bank, brokerTaxPnl, mfCentral, priorCfl, negativeDeclarations } = input;
  const items: DiscrepancyItem[] = [];

  const pushItem = (item: DiscrepancyItem) => items.push(item);

  // 1 & 2. AIS vs Form 16 Gross Salary & TDS
  if (ais && form16 && form16.employer_count > 0) {
    const salDelta = round2(ais.salary_inr - form16.gross_salary_inr);
    const salMatches = Math.abs(salDelta) <= tolerance;
    pushItem({
      id: 'CHK-SAL-01',
      area: 'Salary',
      title: 'AIS vs Form 16 — Gross Salary',
      severity: salMatches ? 'GREEN' : 'RED',
      source_a_label: 'AIS Salary',
      source_a_doc_ids: [ais.doc_id],
      source_a_value_inr: ais.salary_inr,
      source_b_label: `Form 16 (${form16.employer_count} employer${form16.employer_count > 1 ? 's' : ''})`,
      source_b_doc_ids: form16.doc_ids,
      source_b_value_inr: form16.gross_salary_inr,
      delta_inr: salDelta,
      ais_feedback_candidate: !salMatches,
      explanation: salMatches
        ? `AIS and consolidated Form 16 salary match within ₹${tolerance} tolerance.`
        : `Salary differs by ${formatInr(Math.abs(salDelta))}. Verify if an employer revised Form 16/24Q or an employer Form 16 is missing.`,
      recommended_action: salMatches
        ? 'No action required.'
        : 'Confirm all Form 16s are added and check employer 24Q reporting; submit AIS Feedback only if AIS is factually wrong.',
    });

    const tdsDelta = round2(ais.salary_tds_inr - form16.tds_deducted_inr);
    const tdsMatches = Math.abs(tdsDelta) <= tolerance;
    pushItem({
      id: 'CHK-TDS-01',
      area: 'TDS',
      title: 'AIS vs Form 16 — Salary TDS (Sec 192)',
      severity: tdsMatches ? 'GREEN' : 'RED',
      source_a_label: 'AIS Salary TDS',
      source_a_doc_ids: [ais.doc_id],
      source_a_value_inr: ais.salary_tds_inr,
      source_b_label: 'Form 16 TDS',
      source_b_doc_ids: form16.doc_ids,
      source_b_value_inr: form16.tds_deducted_inr,
      delta_inr: tdsDelta,
      ais_feedback_candidate: false,
      explanation: tdsMatches
        ? 'Salary TDS matches between AIS and Form 16.'
        : `TDS differs by ${formatInr(Math.abs(tdsDelta))}. Mismatched TDS credits commonly cause CPC demand notices.`,
      recommended_action: tdsMatches
        ? 'No action required.'
        : 'Cross-check Form 26AS and request employer TDS correction if Part A is missing credits.',
    });
  }

  // 3. Multi-Employer Duplicate Standard Deduction Warning
  if (form16 && form16.employer_count > 1) {
    pushItem({
      id: 'CHK-SAL-02',
      area: 'Job Switch',
      title: 'Multiple Employers — Standard Deduction & Slab Check',
      severity: form16.duplicate_standard_deduction_risk ? 'YELLOW' : 'GREEN',
      source_a_label: 'Combined Std Deduction Claimed',
      source_a_doc_ids: form16.doc_ids,
      source_a_value_inr: form16.combined_standard_deduction_claimed_inr,
      source_b_label: 'Single Annual Cap (New Regime)',
      source_b_doc_ids: [],
      source_b_value_inr: 75000,
      delta_inr: round2(form16.combined_standard_deduction_claimed_inr - 75000),
      ais_feedback_candidate: false,
      explanation: form16.duplicate_standard_deduction_risk
        ? `Both employers applied a standard deduction (total ${formatInr(form16.combined_standard_deduction_claimed_inr)}). ITR-2 allows only one annual standard deduction (₹75,000 New / ₹50,000 Old) and may show balance tax due.`
        : 'Multiple employers detected; standard deduction was not duplicated.',
      recommended_action: form16.duplicate_standard_deduction_risk
        ? 'Phase 4 tax engine will cap standard deduction once and warn of any extra tax payable.'
        : 'Verify combined employer TDS covers consolidated slab rate.',
    });
  }

  // 4. AIS vs Bank Interest (Savings + FD/RD)
  if (ais && bank) {
    const aisInt = round2(ais.savings_interest_inr + ais.fd_interest_inr);
    const bankInt = round2(bank.savings_interest_inr + bank.fd_rd_interest_inr);
    const intDelta = round2(aisInt - bankInt);

    let severity: AuditSeverity = 'GREEN';
    let explanation = 'Bank interest totals match AIS within rounding tolerance.';
    let action = 'No action required.';
    let feedback = false;

    if (intDelta > tolerance) {
      severity = 'RED';
      feedback = true;
      explanation = `AIS reports ${formatInr(intDelta)} more bank interest than your uploaded bank statements. A savings/FD account statement may be missing.`;
      action = 'Check for missing bank accounts/FDs or submit AIS Feedback if an entry is duplicated.';
    } else if (intDelta < -tolerance) {
      severity = 'YELLOW';
      explanation = `Your bank statements show ${formatInr(Math.abs(intDelta))} more interest than AIS (common when banks report only above ₹10,000 thresholds).`;
      action = 'Report the higher actual bank interest figure in Schedule OS.';
    }

    pushItem({
      id: 'CHK-INT-01',
      area: 'Interest',
      title: 'AIS vs Bank Statements — Savings & FD/RD Interest',
      severity,
      source_a_label: 'AIS Interest',
      source_a_doc_ids: [ais.doc_id],
      source_a_value_inr: aisInt,
      source_b_label: 'Bank Statements',
      source_b_doc_ids: bank.doc_ids,
      source_b_value_inr: bankInt,
      delta_inr: intDelta,
      ais_feedback_candidate: feedback,
      explanation,
      recommended_action: action,
    });
  }

  // 5. AIS vs Combined Indian Dividends (Bank + Broker Tax P&L + MFCentral)
  if (ais && (bank || brokerTaxPnl || mfCentral)) {
    const srcDiv = round2(
      (bank?.indian_dividend_inr ?? 0) +
        (brokerTaxPnl?.equity_dividend_inr ?? 0) +
        (mfCentral?.dividend_inr ?? 0)
    );
    const srcDocIds: DocId[] = [
      ...(bank?.doc_ids ?? []),
      ...(brokerTaxPnl ? [brokerTaxPnl.doc_id] : []),
      ...(mfCentral ? [mfCentral.doc_id] : []),
    ];
    const divDelta = round2(ais.indian_dividend_inr - srcDiv);

    let severity: AuditSeverity = 'GREEN';
    let explanation = 'Indian dividend income matches across AIS and uploaded statements.';
    let action = 'No action required.';
    let feedback = false;

    if (divDelta > tolerance) {
      severity = 'RED';
      feedback = true;
      explanation = `AIS reports ${formatInr(divDelta)} more Indian dividend income than uploaded statements.`;
      action = 'Add the missing broker/bank/MF dividend entry or verify AIS for duplicate reporting.';
    } else if (divDelta < -tolerance) {
      severity = 'YELLOW';
      feedback = true;
      explanation = `Uploaded statements show ${formatInr(Math.abs(divDelta))} more dividend income than AIS.`;
      action = 'Confirm full quarterly breakup and report actual dividends received.';
    }

    pushItem({
      id: 'CHK-DIV-01',
      area: 'Dividends',
      title: 'AIS vs Bank / Broker / MFCentral — Indian Dividends',
      severity,
      source_a_label: 'AIS Dividends',
      source_a_doc_ids: [ais.doc_id],
      source_a_value_inr: ais.indian_dividend_inr,
      source_b_label: 'Combined Statements',
      source_b_doc_ids: srcDocIds,
      source_b_value_inr: srcDiv,
      delta_inr: divDelta,
      ais_feedback_candidate: feedback,
      explanation,
      recommended_action: action,
    });
  }

  // 6. Broker Tax P&L Out-of-Scope Hard Stops + AIS vs Broker Equity CG
  if (brokerTaxPnl) {
    if (brokerTaxPnl.out_of_scope_segments.length > 0) {
      const segList = brokerTaxPnl.out_of_scope_segments
        .map((s) => `${s.segment} (${formatInr(s.amount_inr)})`)
        .join(', ');
      pushItem({
        id: 'CHK-EQ-STOP',
        area: 'Broker Scope',
        title: 'Out-of-Scope Segment Detected in Broker Tax P&L',
        severity: 'HARD_STOP',
        source_a_label: 'Broker Tax P&L Out-of-Scope Activity',
        source_a_doc_ids: [brokerTaxPnl.doc_id],
        source_a_value_inr: round2(
          brokerTaxPnl.out_of_scope_segments.reduce((acc, s) => acc + s.amount_inr, 0)
        ),
        source_b_label: 'Allowed v1 Segment',
        source_b_doc_ids: [],
        source_b_value_inr: 0,
        delta_inr: null,
        ais_feedback_candidate: false,
        explanation: `Non-delivery trading segment detected: ${segList}. Intraday, F&O, commodities, currency, and crypto/VDA are outside v1 scope.`,
        recommended_action: 'Hard Stop: consult a qualified Chartered Accountant (ITR-3 / Schedule VDA may apply).',
      });
    }

    if (ais) {
      const aisEqCg = round2(ais.equity_stcg_inr + ais.equity_ltcg_112a_inr);
      const brokerEqCg = round2(brokerTaxPnl.stcg_111a_inr + brokerTaxPnl.ltcg_112a_inr);
      const eqDelta = round2(aisEqCg - brokerEqCg);
      const eqMatches = Math.abs(eqDelta) <= tolerance;

      pushItem({
        id: 'CHK-EQ-01',
        area: 'Indian Equities',
        title: 'AIS vs Broker Tax P&L — Listed Equity Capital Gains',
        severity: eqMatches ? 'GREEN' : 'YELLOW',
        source_a_label: 'AIS Equity CG',
        source_a_doc_ids: [ais.doc_id],
        source_a_value_inr: aisEqCg,
        source_b_label: 'Broker Tax P&L (STCG + LTCG)',
        source_b_doc_ids: [brokerTaxPnl.doc_id],
        source_b_value_inr: brokerEqCg,
        delta_inr: eqDelta,
        ais_feedback_candidate: !eqMatches,
        explanation: eqMatches
          ? 'Indian listed equity capital gains agree with AIS.'
          : `Capital gains differ by ${formatInr(Math.abs(eqDelta))}. AIS frequently misses brokerage fees, splits, or 31 Jan 2018 grandfathering FMV — or you may have another broker account.`,
        recommended_action: eqMatches
          ? 'No action required.'
          : 'Confirm no second Indian broker is missing; if complete, prefer Broker Tax P&L and consider AIS Feedback.',
      });
    }
  }

  // 7. AIS vs MFCentral Mutual Fund Capital Gains
  if (ais && mfCentral) {
    const aisMfCg = round2(ais.mf_stcg_inr + ais.mf_ltcg_inr);
    const mfcCg = round2(
      mfCentral.equity_stcg_inr +
        mfCentral.equity_ltcg_112a_inr +
        mfCentral.debt_other_stcg_inr +
        mfCentral.debt_other_ltcg_inr
    );
    const mfDelta = round2(aisMfCg - mfcCg);
    const mfMatches = Math.abs(mfDelta) <= tolerance;

    pushItem({
      id: 'CHK-MF-01',
      area: 'Mutual Funds',
      title: 'AIS vs MFCentral — Mutual Fund Capital Gains',
      severity: mfMatches ? 'GREEN' : 'YELLOW',
      source_a_label: 'AIS MF CG',
      source_a_doc_ids: [ais.doc_id],
      source_a_value_inr: aisMfCg,
      source_b_label: `MFCentral (${mfCentral.folio_count} folio${mfCentral.folio_count === 1 ? '' : 's'})`,
      source_b_doc_ids: [mfCentral.doc_id],
      source_b_value_inr: mfcCg,
      delta_inr: mfDelta,
      ais_feedback_candidate: !mfMatches,
      explanation: mfMatches
        ? 'Mutual fund capital gains match between AIS and MFCentral.'
        : `MF capital gains differ by ${formatInr(Math.abs(mfDelta))}. Check for missing PAN-linked folios, exit loads, or grandfathering cost differences.`,
      recommended_action: mfMatches
        ? 'No action required.'
        : 'Confirm all PAN-linked folios appear in MFCentral and submit AIS Feedback if AIS overstates gains.',
    });
  }

  // 8. Schedule CFL Prior-Year Timely Filing & 8-Year Expiry
  if (priorCfl) {
    const hasProblem = priorCfl.belated_forfeiture_risk || priorCfl.expired_total_inr > 0;
    pushItem({
      id: 'CHK-CFL-01',
      area: 'Schedule CFL',
      title: 'Prior-Year ITR Filing Status & 8-Year Expiry Check',
      severity: priorCfl.belated_forfeiture_risk
        ? 'RED'
        : priorCfl.expired_total_inr > 0
          ? 'YELLOW'
          : 'GREEN',
      source_a_label: 'Eligible Loss Carry-Forward (STCL + LTCL)',
      source_a_doc_ids: [priorCfl.doc_id],
      source_a_value_inr: round2(priorCfl.eligible_stcl_total_inr + priorCfl.eligible_ltcl_total_inr),
      source_b_label: 'Expired (> 8 AYs)',
      source_b_doc_ids: [priorCfl.doc_id],
      source_b_value_inr: priorCfl.expired_total_inr,
      delta_inr: priorCfl.expired_total_inr > 0 ? priorCfl.expired_total_inr : 0,
      ais_feedback_candidate: false,
      explanation: priorCfl.belated_forfeiture_risk
        ? `Prior return (${priorCfl.prior_ay}) was filed belatedly u/s 139(4) — brought-forward capital losses are forfeited.`
        : priorCfl.expired_total_inr > 0
          ? `${formatInr(priorCfl.expired_total_inr)} of prior losses exceeded the 8-AY limit and are excluded automatically.`
          : `Prior return (${priorCfl.prior_ay}) verified for Schedule CFL carry-forward (${priorCfl.filing_section}).`,
      recommended_action: hasProblem
        ? 'Review Schedule CFL eligibility rows before offsetting FY 2025–26 capital gains.'
        : 'Proceed to Phase 4 Schedule CFL / CYLA / BFLA computation.',
    });
  }

  // 9. Gate 1 Negative Declarations vs AIS Contradictions
  if (ais) {
    const negIds = new Set(negativeDeclarations.map((n) => n.toggleId));

    if (
      negIds.has('has_bank_interest_or_dividends') &&
      ais.savings_interest_inr + ais.fd_interest_inr + ais.indian_dividend_inr > tolerance
    ) {
      const total = round2(ais.savings_interest_inr + ais.fd_interest_inr + ais.indian_dividend_inr);
      pushItem({
        id: 'CHK-NEG-INT',
        area: 'Negative Declaration',
        title: 'Contradiction: Declared No Interest/Dividends, But AIS Shows Income',
        severity: 'RED',
        source_a_label: 'AIS Interest + Dividends',
        source_a_doc_ids: [ais.doc_id],
        source_a_value_inr: total,
        source_b_label: 'Gate 1 Declaration',
        source_b_doc_ids: [],
        source_b_value_inr: 0,
        delta_inr: total,
        ais_feedback_candidate: true,
        explanation: `You answered "No" to bank interest & Indian dividends in Gate 1, but AIS reports ${formatInr(total)}.`,
        recommended_action: 'Go back to Gate 1, switch that toggle to "Yes", and upload the bank/dividend statement.',
      });
    }

    if (
      negIds.has('has_indian_listed_equities') &&
      ais.equity_stcg_inr + ais.equity_ltcg_112a_inr > tolerance
    ) {
      const total = round2(ais.equity_stcg_inr + ais.equity_ltcg_112a_inr);
      pushItem({
        id: 'CHK-NEG-EQ',
        area: 'Negative Declaration',
        title: 'Contradiction: Declared No Indian Stock Sales, But AIS Shows Equity CG',
        severity: 'RED',
        source_a_label: 'AIS Equity CG',
        source_a_doc_ids: [ais.doc_id],
        source_a_value_inr: total,
        source_b_label: 'Gate 1 Declaration',
        source_b_doc_ids: [],
        source_b_value_inr: 0,
        delta_inr: total,
        ais_feedback_candidate: true,
        explanation: `You answered "No" to Indian stock sales in Gate 1, but AIS reports ${formatInr(total)}.`,
        recommended_action: 'Update Gate 1 to "Yes" and upload your broker-generated Tax P&L report.',
      });
    }

    if (negIds.has('has_indian_mutual_funds') && ais.mf_stcg_inr + ais.mf_ltcg_inr > tolerance) {
      const total = round2(ais.mf_stcg_inr + ais.mf_ltcg_inr);
      pushItem({
        id: 'CHK-NEG-MF',
        area: 'Negative Declaration',
        title: 'Contradiction: Declared No Mutual Fund Sales, But AIS Shows MF CG',
        severity: 'RED',
        source_a_label: 'AIS MF CG',
        source_a_doc_ids: [ais.doc_id],
        source_a_value_inr: total,
        source_b_label: 'Gate 1 Declaration',
        source_b_doc_ids: [],
        source_b_value_inr: 0,
        delta_inr: total,
        ais_feedback_candidate: true,
        explanation: `You answered "No" to Indian mutual funds in Gate 1, but AIS reports ${formatInr(total)}.`,
        recommended_action: 'Update Gate 1 to "Yes" and upload your MFCentral / CAMS / KFintech statement.',
      });
    }
  }

  const counts: DiscrepancyCounts = {
    green: items.filter((i) => i.severity === 'GREEN').length,
    yellow: items.filter((i) => i.severity === 'YELLOW').length,
    red: items.filter((i) => i.severity === 'RED').length,
    hard_stop: items.filter((i) => i.severity === 'HARD_STOP').length,
  };

  return {
    items,
    counts,
    has_blocking_issues: counts.red > 0 || counts.hard_stop > 0,
    tolerance_inr: tolerance,
  };
}
