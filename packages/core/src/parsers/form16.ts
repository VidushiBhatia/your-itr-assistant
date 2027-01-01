import type { Confidence, DocId } from '../models/common.js';
import { parseCsvTable, parseInrNumber, round2 } from './csv.js';

export interface ParsedForm16Employer {
  doc_id: DocId;
  source_file: string;
  employer_label: string;
  gross_salary_inr: number;
  perquisites_17_2_inr: number;
  hra_exempt_10_13a_inr: number;
  standard_deduction_inr: number;
  professional_tax_inr: number;
  nps_80ccd2_inr: number;
  deduction_80c_inr: number;
  deduction_80d_inr: number;
  tds_deducted_inr: number;
  confidence: Confidence;
}

export interface ConsolidatedForm16Summary {
  employers: ParsedForm16Employer[];
  employer_count: number;
  doc_ids: DocId[];
  gross_salary_inr: number;
  perquisites_17_2_inr: number;
  hra_exempt_10_13a_inr: number;
  combined_standard_deduction_claimed_inr: number;
  duplicate_standard_deduction_risk: boolean;
  professional_tax_inr: number;
  nps_80ccd2_inr: number;
  deduction_80c_inr: number;
  deduction_80d_inr: number;
  tds_deducted_inr: number;
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number {
  for (const key of keys) {
    if (key in obj && obj[key] !== undefined && obj[key] !== null) {
      return parseInrNumber(obj[key]);
    }
  }
  return 0;
}

function parseFromObject(
  obj: Record<string, unknown>,
  docId: DocId,
  sourceFile: string,
  confidence: Confidence
): ParsedForm16Employer {
  const employerLabel =
    typeof obj['employer_label'] === 'string' && obj['employer_label'].trim()
      ? obj['employer_label'].trim()
      : typeof obj['employerName'] === 'string' && obj['employerName'].trim()
        ? obj['employerName'].trim()
        : `Employer (${docId})`;

  return {
    doc_id: docId,
    source_file: sourceFile,
    employer_label: employerLabel,
    gross_salary_inr: round2(pickNumber(obj, ['gross_salary_inr', 'gross_salary', 'grossSalary'])),
    perquisites_17_2_inr: round2(
      pickNumber(obj, ['perquisites_17_2_inr', 'rsu_perquisite_inr', 'perquisites_17_2', 'perquisites'])
    ),
    hra_exempt_10_13a_inr: round2(pickNumber(obj, ['hra_exempt_10_13a_inr', 'hra_exempt_inr', 'hra'])),
    standard_deduction_inr: round2(
      pickNumber(obj, ['standard_deduction_inr', 'standard_deduction', 'std_deduction'])
    ),
    professional_tax_inr: round2(pickNumber(obj, ['professional_tax_inr', 'professional_tax', 'prof_tax'])),
    nps_80ccd2_inr: round2(pickNumber(obj, ['nps_80ccd2_inr', 'nps_80ccd2', 'sec_80ccd2'])),
    deduction_80c_inr: round2(pickNumber(obj, ['deduction_80c_inr', 'sec_80c', 'deduction_80c'])),
    deduction_80d_inr: round2(pickNumber(obj, ['deduction_80d_inr', 'sec_80d', 'deduction_80d'])),
    tds_deducted_inr: round2(pickNumber(obj, ['tds_deducted_inr', 'tds_inr', 'tds'])),
    confidence,
  };
}

function matchLabeledAmount(text: string, pattern: RegExp): number {
  const m = pattern.exec(text);
  return m?.[1] ? parseInrNumber(m[1]) : 0;
}

export function parseForm16(text: string, docId: DocId, sourceFile: string): ParsedForm16Employer {
  const trimmed = text.trim();
  const lowerName = sourceFile.toLowerCase();

  if (lowerName.endsWith('.json') || trimmed.startsWith('{')) {
    const parsed: unknown = JSON.parse(trimmed);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error(`Invalid Form 16 JSON in ${sourceFile}.`);
    }
    return parseFromObject(parsed as Record<string, unknown>, docId, sourceFile, 'parsed_high');
  }

  if (lowerName.endsWith('.csv')) {
    const table = parseCsvTable(trimmed);
    const firstRow = table.rows[0];
    if (!firstRow) {
      throw new Error(`Form 16 CSV in ${sourceFile} has no data rows.`);
    }
    return parseFromObject(firstRow, docId, sourceFile, 'parsed_high');
  }

  // Fallback labeled plain-text extraction (skips inline section citations like "u/s 17(2)" or "u/s 10(13A)")
  const sectionSkip = '(?:[^0-9\\n]*(?:u\\/s|sec(?:tion)?\\.?)\\s*\\d+[a-z0-9()]*)*';
  return {
    doc_id: docId,
    source_file: sourceFile,
    employer_label: `Employer (${docId})`,
    gross_salary_inr: matchLabeledAmount(trimmed, new RegExp(`gross\\s+salary${sectionSkip}[^0-9\\n]*([\\d,]+(?:\\.\\d+)?)`, 'i')),
    perquisites_17_2_inr: matchLabeledAmount(trimmed, new RegExp(`perquisites?${sectionSkip}[^0-9\\n]*([\\d,]+(?:\\.\\d+)?)`, 'i')),
    hra_exempt_10_13a_inr: matchLabeledAmount(trimmed, new RegExp(`(?:house\\s+rent\\s+allowance|hra)${sectionSkip}[^0-9\\n]*([\\d,]+(?:\\.\\d+)?)`, 'i')),
    standard_deduction_inr: matchLabeledAmount(trimmed, new RegExp(`standard\\s+deduction${sectionSkip}[^0-9\\n]*([\\d,]+(?:\\.\\d+)?)`, 'i')),
    professional_tax_inr: matchLabeledAmount(trimmed, new RegExp(`(?:tax\\s+on\\s+employment|professional\\s+tax)${sectionSkip}[^0-9\\n]*([\\d,]+(?:\\.\\d+)?)`, 'i')),
    nps_80ccd2_inr: matchLabeledAmount(trimmed, /80ccd\s*\(\s*2\s*\)[^0-9\n]*([\d,]+(?:\.\d+)?)/i),
    deduction_80c_inr: matchLabeledAmount(trimmed, /\b80c(?![a-z])[^0-9\n]*([\d,]+(?:\.\d+)?)/i),
    deduction_80d_inr: matchLabeledAmount(trimmed, /\b80d(?![a-z])[^0-9\n]*([\d,]+(?:\.\d+)?)/i),
    tds_deducted_inr: matchLabeledAmount(trimmed, new RegExp(`(?:(?:total\\s+)?tax\\s+deducted|tds)${sectionSkip}[^0-9\\n]*([\\d,]+(?:\\.\\d+)?)`, 'i')),
    confidence: 'parsed_review',
  };
}

export function consolidateForm16s(employers: ParsedForm16Employer[]): ConsolidatedForm16Summary {
  const sum = (fn: (e: ParsedForm16Employer) => number): number =>
    round2(employers.reduce((acc, e) => acc + fn(e), 0));

  const combinedStdDed = sum((e) => e.standard_deduction_inr);
  // Single annual cap is ₹75,000 under New Regime (₹50,000 under Old Regime)
  const duplicateRisk =
    employers.length > 1 && employers.filter((e) => e.standard_deduction_inr > 0).length > 1;

  return {
    employers,
    employer_count: employers.length,
    doc_ids: employers.map((e) => e.doc_id),
    gross_salary_inr: sum((e) => e.gross_salary_inr),
    perquisites_17_2_inr: sum((e) => e.perquisites_17_2_inr),
    hra_exempt_10_13a_inr: sum((e) => e.hra_exempt_10_13a_inr),
    combined_standard_deduction_claimed_inr: combinedStdDed,
    duplicate_standard_deduction_risk: duplicateRisk,
    professional_tax_inr: sum((e) => e.professional_tax_inr),
    nps_80ccd2_inr: sum((e) => e.nps_80ccd2_inr),
    deduction_80c_inr: sum((e) => e.deduction_80c_inr),
    deduction_80d_inr: sum((e) => e.deduction_80d_inr),
    tds_deducted_inr: sum((e) => e.tds_deducted_inr),
  };
}
