import type { DocId, Provenance } from '../models/common.js';
import { parseInrNumber, round2 } from './csv.js';

export interface ParsedAisSummary {
  doc_id: DocId;
  assessment_year: string;
  salary_inr: number;
  salary_tds_inr: number;
  savings_interest_inr: number;
  fd_interest_inr: number;
  indian_dividend_inr: number;
  dividend_tds_inr: number;
  equity_stcg_inr: number;
  equity_ltcg_112a_inr: number;
  mf_stcg_inr: number;
  mf_ltcg_inr: number;
  other_tds_inr: number;
  entry_count: number;
  provenance: Provenance;
}

function numField(obj: Record<string, unknown>, keys: string[]): number {
  for (const key of keys) {
    if (key in obj && obj[key] !== undefined && obj[key] !== null) {
      return parseInrNumber(obj[key]);
    }
  }
  return 0;
}

function sumCbdtItems(raw: unknown): { amount: number; tds: number; count: number } {
  if (!Array.isArray(raw)) return { amount: 0, tds: 0, count: 0 };
  let amount = 0;
  let tds = 0;
  for (const item of raw) {
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      amount += numField(rec, ['reportedAmount', 'derivedAmount', 'reported_amount_inr', 'amount', 'value']);
      tds += numField(rec, ['tdsAmount', 'tds_inr', 'tds', 'taxDeducted']);
    }
  }
  return { amount: round2(amount), tds: round2(tds), count: raw.length };
}

export function parseAisJson(jsonText: string, docId: DocId, sourceFile: string): ParsedAisSummary {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error(`Invalid AIS JSON in ${sourceFile}.`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`AIS JSON in ${sourceFile} must be an object.`);
  }

  const root = parsed as Record<string, unknown>;
  const assessmentYear =
    typeof root['assessment_year'] === 'string'
      ? root['assessment_year']
      : typeof root['assessmentYear'] === 'string'
        ? root['assessmentYear']
        : 'AY_2026_27';

  let salaryInr = 0;
  let salaryTdsInr = 0;
  let savingsInterestInr = 0;
  let fdInterestInr = 0;
  let indianDividendInr = 0;
  let dividendTdsInr = 0;
  let equityStcgInr = 0;
  let equityLtcg112aInr = 0;
  let mfStcgInr = 0;
  let mfLtcgInr = 0;
  let otherTdsInr = 0;
  let entryCount = 0;

  if (Array.isArray(root['entries'])) {
    for (const rawEntry of root['entries']) {
      if (!rawEntry || typeof rawEntry !== 'object') continue;
      const entry = rawEntry as Record<string, unknown>;
      const category = String(entry['category'] ?? '').trim().toUpperCase();
      const amount = numField(entry, ['reported_amount_inr', 'amount_inr', 'amount', 'reportedAmount']);
      const tds = numField(entry, ['tds_inr', 'tds', 'tdsAmount']);
      entryCount += 1;

      switch (category) {
        case 'SALARY':
          salaryInr += amount;
          salaryTdsInr += tds;
          break;
        case 'SAVINGS_INTEREST':
          savingsInterestInr += amount;
          otherTdsInr += tds;
          break;
        case 'FD_INTEREST':
        case 'RD_INTEREST':
        case 'DEPOSIT_INTEREST':
          fdInterestInr += amount;
          otherTdsInr += tds;
          break;
        case 'INDIAN_DIVIDEND':
        case 'DIVIDEND':
          indianDividendInr += amount;
          dividendTdsInr += tds;
          break;
        case 'EQUITY_STCG':
        case 'EQUITY_STCG_111A':
          equityStcgInr += amount;
          otherTdsInr += tds;
          break;
        case 'EQUITY_LTCG_112A':
        case 'EQUITY_LTCG':
          equityLtcg112aInr += amount;
          otherTdsInr += tds;
          break;
        case 'MF_STCG':
          mfStcgInr += amount;
          otherTdsInr += tds;
          break;
        case 'MF_LTCG':
        case 'MF_LTCG_112A':
          mfLtcgInr += amount;
          otherTdsInr += tds;
          break;
        default:
          otherTdsInr += tds;
          break;
      }
    }
  } else {
    // Support common CBDT AIS JSON section wrappers
    const inner =
      (root['annualInformationStatement'] as Record<string, unknown> | undefined) ??
      (root['ais'] as Record<string, unknown> | undefined) ??
      root;

    const sal = sumCbdtItems(inner['salary']);
    salaryInr = sal.amount;
    salaryTdsInr = sal.tds;
    entryCount += sal.count;

    const sav = sumCbdtItems(inner['interestFromSavingsBank']);
    savingsInterestInr = sav.amount;
    otherTdsInr += sav.tds;
    entryCount += sav.count;

    const fd = sumCbdtItems(inner['interestFromDeposit']);
    fdInterestInr = fd.amount;
    otherTdsInr += fd.tds;
    entryCount += fd.count;

    const div = sumCbdtItems(inner['dividend']);
    indianDividendInr = div.amount;
    dividendTdsInr = div.tds;
    entryCount += div.count;

    const eq = sumCbdtItems(inner['saleOfSecurities']);
    equityStcgInr = numField(inner, ['equityStcgInr']);
    equityLtcg112aInr = eq.amount > 0 ? eq.amount : numField(inner, ['equityLtcg112aInr']);
    otherTdsInr += eq.tds;
    entryCount += eq.count;

    const mf = sumCbdtItems(inner['saleOfMutualFund']);
    mfStcgInr = numField(inner, ['mfStcgInr']);
    mfLtcgInr = mf.amount > 0 ? mf.amount : numField(inner, ['mfLtcgInr']);
    otherTdsInr += mf.tds;
    entryCount += mf.count;
  }

  return {
    doc_id: docId,
    assessment_year: assessmentYear,
    salary_inr: round2(salaryInr),
    salary_tds_inr: round2(salaryTdsInr),
    savings_interest_inr: round2(savingsInterestInr),
    fd_interest_inr: round2(fdInterestInr),
    indian_dividend_inr: round2(indianDividendInr),
    dividend_tds_inr: round2(dividendTdsInr),
    equity_stcg_inr: round2(equityStcgInr),
    equity_ltcg_112a_inr: round2(equityLtcg112aInr),
    mf_stcg_inr: round2(mfStcgInr),
    mf_ltcg_inr: round2(mfLtcgInr),
    other_tds_inr: round2(otherTdsInr),
    entry_count: entryCount,
    provenance: {
      doc_id: docId,
      source_file: sourceFile,
      source_locator: 'ais_json',
      currency: 'INR',
      confidence: 'parsed_high',
    },
  };
}
