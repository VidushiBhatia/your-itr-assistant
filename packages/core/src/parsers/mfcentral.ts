import type { DocId } from '../models/common.js';
import { parseCsvTable, parseInrNumber, round2 } from './csv.js';

export interface ParsedMfCentralSummary {
  doc_id: DocId;
  doc_ids: DocId[];
  source_file: string;
  folio_count: number;
  scheme_count: number;
  equity_stcg_inr: number;
  equity_ltcg_112a_inr: number;
  debt_other_stcg_inr: number;
  debt_other_ltcg_inr: number;
  dividend_inr: number;
  tds_inr: number;
  row_count: number;
}

export function parseMfCentralCsvOrJson(
  text: string,
  docId: DocId,
  sourceFile: string
): ParsedMfCentralSummary {
  const folios = new Set<string>();
  const schemes = new Set<string>();
  let eqStcg = 0;
  let eqLtcg = 0;
  let debtStcg = 0;
  let debtLtcg = 0;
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
        eqStcg = parseInrNumber(obj['equity_stcg_inr']);
        eqLtcg = parseInrNumber(obj['equity_ltcg_112a_inr']);
        debtStcg = parseInrNumber(obj['debt_other_stcg_inr']);
        debtLtcg = parseInrNumber(obj['debt_other_ltcg_inr']);
        dividend = parseInrNumber(obj['dividend_inr']);
        tds = parseInrNumber(obj['tds_inr']);
        rowCount = 1;
      }
    }
  } else {
    const table = parseCsvTable(trimmed);
    for (const r of table.rows) rows.push(r);
  }

  for (const row of rows) {
    rowCount += 1;
    const folio = String(row['folio'] ?? row['folio_no'] ?? '').trim();
    const scheme = String(row['scheme'] ?? row['scheme_name'] ?? row['isin'] ?? '').trim();
    if (folio) folios.add(folio);
    if (scheme) schemes.add(scheme);

    const fundType = String(row['fund_type'] ?? row['asset_class'] ?? 'EQUITY').trim().toUpperCase();
    const isEquity = fundType.includes('EQUITY');
    const stcg = parseInrNumber(row['stcg_inr'] ?? row['stcg'] ?? 0);
    const ltcg = parseInrNumber(row['ltcg_inr'] ?? row['ltcg_112a_inr'] ?? row['ltcg'] ?? 0);

    if (isEquity) {
      eqStcg += stcg;
      eqLtcg += ltcg;
    } else {
      debtStcg += stcg;
      debtLtcg += ltcg;
    }

    dividend += parseInrNumber(row['dividend_inr'] ?? row['dividend'] ?? 0);
    tds += parseInrNumber(row['tds_inr'] ?? row['tds'] ?? 0);
  }

  return {
    doc_id: docId,
    doc_ids: [docId],
    source_file: sourceFile,
    folio_count: folios.size,
    scheme_count: schemes.size,
    equity_stcg_inr: round2(eqStcg),
    equity_ltcg_112a_inr: round2(eqLtcg),
    debt_other_stcg_inr: round2(debtStcg),
    debt_other_ltcg_inr: round2(debtLtcg),
    dividend_inr: round2(dividend),
    tds_inr: round2(tds),
    row_count: rowCount,
  };
}

export function mergeMfCentralSummaries(items: ParsedMfCentralSummary[]): ParsedMfCentralSummary {
  if (items.length === 0) {
    throw new Error('Cannot merge an empty list of MFCentral summaries.');
  }
  if (items.length === 1) {
    return items[0]!;
  }

  const docIds: DocId[] = [];
  const sourceFiles: string[] = [];
  let folioCount = 0;
  let schemeCount = 0;
  let eqStcg = 0;
  let eqLtcg = 0;
  let debtStcg = 0;
  let debtLtcg = 0;
  let dividend = 0;
  let tds = 0;
  let rowCount = 0;

  for (const item of items) {
    docIds.push(...item.doc_ids);
    sourceFiles.push(item.source_file);
    folioCount += item.folio_count;
    schemeCount += item.scheme_count;
    eqStcg += item.equity_stcg_inr;
    eqLtcg += item.equity_ltcg_112a_inr;
    debtStcg += item.debt_other_stcg_inr;
    debtLtcg += item.debt_other_ltcg_inr;
    dividend += item.dividend_inr;
    tds += item.tds_inr;
    rowCount += item.row_count;
  }

  return {
    doc_id: items[0]!.doc_id,
    doc_ids: docIds,
    source_file: sourceFiles.join(', '),
    folio_count: folioCount,
    scheme_count: schemeCount,
    equity_stcg_inr: round2(eqStcg),
    equity_ltcg_112a_inr: round2(eqLtcg),
    debt_other_stcg_inr: round2(debtStcg),
    debt_other_ltcg_inr: round2(debtLtcg),
    dividend_inr: round2(dividend),
    tds_inr: round2(tds),
    row_count: rowCount,
  };
}
