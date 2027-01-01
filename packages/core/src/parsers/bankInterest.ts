import type { DocId } from '../models/common.js';
import {
  bucketDividendQuarter,
  parseCsvTable,
  parseInrNumber,
  round2,
  type DividendQuarterKey,
} from './csv.js';

export type DividendQuarterTotals = Record<DividendQuarterKey, number>;

export interface ParsedBankSummary {
  doc_ids: DocId[];
  savings_interest_inr: number;
  fd_rd_interest_inr: number;
  indian_dividend_inr: number;
  tds_inr: number;
  dividend_quarters: DividendQuarterTotals;
  row_count: number;
}

export function createEmptyDividendQuarters(): DividendQuarterTotals {
  return {
    Q1_APR_JUN15: 0,
    Q2_JUN16_SEP15: 0,
    Q3_SEP16_DEC15: 0,
    Q4_DEC16_MAR15: 0,
    Q5_MAR16_MAR31: 0,
  };
}

export function parseBankInterestCsvOrJson(
  text: string,
  docId: DocId,
  sourceFile: string
): ParsedBankSummary {
  const quarters = createEmptyDividendQuarters();
  let savings = 0;
  let fd = 0;
  let dividend = 0;
  let tds = 0;
  let rowCount = 0;

  const trimmed = text.trim();
  const rows: Array<Record<string, unknown>> = [];

  if (sourceFile.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (item && typeof item === 'object') rows.push(item as Record<string, unknown>);
      }
    } else if (parsed && typeof parsed === 'object') {
      const obj = parsed as Record<string, unknown>;
      if (Array.isArray(obj['rows'])) {
        for (const item of obj['rows']) {
          if (item && typeof item === 'object') rows.push(item as Record<string, unknown>);
        }
      } else {
        savings = parseInrNumber(obj['savings_interest_inr']);
        fd = parseInrNumber(obj['fd_rd_interest_inr'] ?? obj['fd_interest_inr']);
        dividend = parseInrNumber(obj['indian_dividend_inr'] ?? obj['dividend_inr']);
        tds = parseInrNumber(obj['tds_inr']);
        quarters.Q4_DEC16_MAR15 = dividend;
        rowCount = 1;
      }
    }
  } else {
    const table = parseCsvTable(trimmed);
    for (const r of table.rows) rows.push(r);
  }

  for (const row of rows) {
    rowCount += 1;
    const rawType = String(row['type'] ?? row['category'] ?? row['income_type'] ?? 'SAVINGS_INTEREST')
      .trim()
      .toUpperCase();
    const amount = parseInrNumber(row['amount_inr'] ?? row['amount'] ?? row['interest_inr'] ?? 0);
    const rowTds = parseInrNumber(row['tds_inr'] ?? row['tds'] ?? 0);
    const date = String(row['date'] ?? row['credit_date'] ?? '2026-03-31').trim();

    tds += rowTds;
    if (rawType.includes('DIV')) {
      dividend += amount;
      quarters[bucketDividendQuarter(date)] += amount;
    } else if (rawType.includes('FD') || rawType.includes('RD') || rawType.includes('TERM') || rawType.includes('DEPOSIT')) {
      fd += amount;
    } else {
      savings += amount;
    }
  }

  for (const key of Object.keys(quarters) as DividendQuarterKey[]) {
    quarters[key] = round2(quarters[key]);
  }

  return {
    doc_ids: [docId],
    savings_interest_inr: round2(savings),
    fd_rd_interest_inr: round2(fd),
    indian_dividend_inr: round2(dividend),
    tds_inr: round2(tds),
    dividend_quarters: quarters,
    row_count: rowCount,
  };
}

export function mergeBankSummaries(items: ParsedBankSummary[]): ParsedBankSummary {
  const quarters = createEmptyDividendQuarters();
  const docIds: DocId[] = [];
  let savings = 0;
  let fd = 0;
  let dividend = 0;
  let tds = 0;
  let rowCount = 0;

  for (const item of items) {
    docIds.push(...item.doc_ids);
    savings += item.savings_interest_inr;
    fd += item.fd_rd_interest_inr;
    dividend += item.indian_dividend_inr;
    tds += item.tds_inr;
    rowCount += item.row_count;
    for (const key of Object.keys(quarters) as DividendQuarterKey[]) {
      quarters[key] = round2(quarters[key] + item.dividend_quarters[key]);
    }
  }

  return {
    doc_ids: docIds,
    savings_interest_inr: round2(savings),
    fd_rd_interest_inr: round2(fd),
    indian_dividend_inr: round2(dividend),
    tds_inr: round2(tds),
    dividend_quarters: quarters,
    row_count: rowCount,
  };
}
