import type { DocId } from '../models/common.js';
import { parseInrNumber, round2 } from './csv.js';

export type PriorFilingSection = '139_1_TIMELY' | '139_4_BELATED' | 'UNKNOWN';

export interface CflYearRow {
  loss_ay: string;
  stcl_inr: number;
  ltcl_inr: number;
  eligible_for_ay_2026_27: boolean;
  expired: boolean;
  reason?: string;
}

export interface ParsedPriorItrCfl {
  doc_id: DocId;
  source_file: string;
  prior_ay: string;
  filing_section: PriorFilingSection;
  filed_date?: string;
  rows: CflYearRow[];
  eligible_stcl_total_inr: number;
  eligible_ltcl_total_inr: number;
  expired_total_inr: number;
  belated_forfeiture_risk: boolean;
}

const TARGET_AY_START_YEAR = 2026; // AY 2026-27

function parseAyStartYear(ayLabel: string): number | null {
  const m = /(\d{4})/.exec(ayLabel);
  return m?.[1] ? Number(m[1]) : null;
}

function normalizeFilingSection(raw: unknown): PriorFilingSection {
  const s = String(raw ?? '').trim().toUpperCase();
  if (s.includes('139(1)') || s.includes('139_1') || s === '11' || s.includes('TIMELY')) {
    return '139_1_TIMELY';
  }
  if (s.includes('139(4)') || s.includes('139_4') || s === '12' || s.includes('BELATED')) {
    return '139_4_BELATED';
  }
  return 'UNKNOWN';
}

export function parsePriorItrCflJson(
  jsonText: string,
  docId: DocId,
  sourceFile: string
): ParsedPriorItrCfl {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error(`Invalid prior-year ITR JSON in ${sourceFile}.`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Prior-year ITR JSON in ${sourceFile} must be an object.`);
  }

  const root = parsed as Record<string, unknown>;
  const itr2 =
    ((root['ITR'] as Record<string, unknown> | undefined)?.['ITR2'] as Record<string, unknown> | undefined) ??
    root;
  const partAGen1 = itr2['PartA_GEN1'] as Record<string, unknown> | undefined;
  const filingStatus = partAGen1?.['FilingStatus'] as Record<string, unknown> | undefined;

  const priorAy = String(
    root['prior_ay'] ??
      root['assessment_year'] ??
      (itr2['Form_ITR2'] as Record<string, unknown> | undefined)?.['AssessmentYear'] ??
      'AY_2025_26'
  );

  const filingSection = normalizeFilingSection(
    root['filing_section'] ?? filingStatus?.['ReturnFileSec']
  );
  const filedDate =
    typeof root['filed_date'] === 'string'
      ? root['filed_date']
      : typeof filingStatus?.['OrigRetFiledDate'] === 'string'
        ? filingStatus['OrigRetFiledDate']
        : undefined;

  const rawRows: Array<Record<string, unknown>> = [];
  if (Array.isArray(root['cfl_losses'])) {
    for (const item of root['cfl_losses']) {
      if (item && typeof item === 'object') rawRows.push(item as Record<string, unknown>);
    }
  } else {
    const schedCfl = itr2['ScheduleCFL'] as Record<string, unknown> | undefined;
    const lossList = schedCfl?.['LossCFOtherThanHP'] ?? schedCfl?.['CapitalLossCF'];
    if (Array.isArray(lossList)) {
      for (const item of lossList) {
        if (item && typeof item === 'object') rawRows.push(item as Record<string, unknown>);
      }
    }
  }

  const belatedRisk = filingSection === '139_4_BELATED';
  const rows: CflYearRow[] = [];
  let eligibleStcl = 0;
  let eligibleLtcl = 0;
  let expiredTotal = 0;

  for (const r of rawRows) {
    const lossAy = String(r['loss_ay'] ?? r['ay'] ?? priorAy);
    const stcl = round2(parseInrNumber(r['stcl_inr'] ?? r['STCGLossCF'] ?? 0));
    const ltcl = round2(parseInrNumber(r['ltcl_inr'] ?? r['LTCGLossCF'] ?? 0));
    const startYear = parseAyStartYear(lossAy);
    const ageYears = startYear !== null ? TARGET_AY_START_YEAR - startYear : 0;
    const expired = ageYears > 8;

    let eligible = true;
    let reason: string | undefined;

    if (expired) {
      eligible = false;
      reason = `Loss from ${lossAy} is older than 8 assessment years and has expired before AY 2026–27.`;
      expiredTotal += stcl + ltcl;
    } else if (belatedRisk) {
      eligible = false;
      reason = `Prior return filed belatedly u/s 139(4) — capital losses cannot be carried forward.`;
    } else {
      eligibleStcl += stcl;
      eligibleLtcl += ltcl;
    }

    rows.push({
      loss_ay: lossAy,
      stcl_inr: stcl,
      ltcl_inr: ltcl,
      eligible_for_ay_2026_27: eligible,
      expired,
      reason,
    });
  }

  return {
    doc_id: docId,
    source_file: sourceFile,
    prior_ay: priorAy,
    filing_section: filingSection,
    filed_date: filedDate,
    rows,
    eligible_stcl_total_inr: round2(eligibleStcl),
    eligible_ltcl_total_inr: round2(eligibleLtcl),
    expired_total_inr: round2(expiredTotal),
    belated_forfeiture_risk: belatedRisk,
  };
}
