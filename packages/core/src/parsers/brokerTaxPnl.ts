import type { DocId } from '../models/common.js';
import { parseCsvTable, parseInrNumber, round2 } from './csv.js';

export interface BrokerTaxPnlColumnMapping {
  segment?: string;
  stcg_111a?: string;
  ltcg_112a?: string;
  dividend?: string;
  buy_value?: string;
  sell_value?: string;
  fmv_31jan2018?: string;
}

export interface OutOfScopeSegmentHit {
  segment: string;
  amount_inr: number;
}

export interface ParsedBrokerTaxPnl {
  doc_id: DocId;
  doc_ids: DocId[];
  source_file: string;
  detected_headers: string[];
  applied_mapping: BrokerTaxPnlColumnMapping;
  stcg_111a_inr: number;
  ltcg_112a_inr: number;
  equity_dividend_inr: number;
  buy_value_inr: number;
  sell_value_inr: number;
  has_grandfathering_fmv: boolean;
  out_of_scope_segments: OutOfScopeSegmentHit[];
  row_count: number;
}

const OUT_OF_SCOPE_SEGMENT_REGEX =
  /intraday|speculative|f&o|fno|futures|options|derivative|currency|commodity|vda|crypto|buyback|buy[-_ ]?back/i;

function findHeader(headers: string[], candidates: string[]): string | undefined {
  for (const candidate of candidates) {
    const exact = headers.find((h) => h === candidate);
    if (exact) return exact;
  }
  for (const candidate of candidates) {
    const partial = headers.find((h) => h.includes(candidate));
    if (partial) return partial;
  }
  return undefined;
}

export function detectBrokerTaxPnlMapping(headers: string[]): BrokerTaxPnlColumnMapping {
  const normalized = headers.map((h) => h.trim().toLowerCase());
  return {
    segment: findHeader(normalized, ['segment', 'asset_type', 'category', 'type']),
    stcg_111a: findHeader(normalized, ['stcg_111a_inr', 'stcg_111a', 'short_term', 'stcg']),
    ltcg_112a: findHeader(normalized, ['ltcg_112a_inr', 'ltcg_112a', 'long_term', 'ltcg']),
    dividend: findHeader(normalized, ['dividend_inr', 'dividend']),
    buy_value: findHeader(normalized, ['buy_value_inr', 'buy_value', 'cost_of_acquisition', 'buy_amount']),
    sell_value: findHeader(normalized, ['sell_value_inr', 'sell_value', 'full_value_consideration', 'sell_amount']),
    fmv_31jan2018: findHeader(normalized, ['fmv_31jan2018', 'fmv_2018', 'grandfather']),
  };
}

export function parseBrokerTaxPnlCsv(
  csvText: string,
  docId: DocId,
  sourceFile: string,
  customMapping?: BrokerTaxPnlColumnMapping
): ParsedBrokerTaxPnl {
  const { headers, rows } = parseCsvTable(csvText);
  const autoMapping = detectBrokerTaxPnlMapping(headers);
  const mapping: BrokerTaxPnlColumnMapping = {
    segment: customMapping?.segment ?? autoMapping.segment,
    stcg_111a: customMapping?.stcg_111a ?? autoMapping.stcg_111a,
    ltcg_112a: customMapping?.ltcg_112a ?? autoMapping.ltcg_112a,
    dividend: customMapping?.dividend ?? autoMapping.dividend,
    buy_value: customMapping?.buy_value ?? autoMapping.buy_value,
    sell_value: customMapping?.sell_value ?? autoMapping.sell_value,
    fmv_31jan2018: customMapping?.fmv_31jan2018 ?? autoMapping.fmv_31jan2018,
  };

  let stcg = 0;
  let ltcg = 0;
  let dividend = 0;
  let buyValue = 0;
  let sellValue = 0;
  let hasGrandfathering = false;
  const outOfScopeSegments: OutOfScopeSegmentHit[] = [];

  for (const row of rows) {
    const segmentRaw = mapping.segment ? (row[mapping.segment] ?? '').trim() : 'DELIVERY';
    const rowStcg = mapping.stcg_111a ? parseInrNumber(row[mapping.stcg_111a]) : 0;
    const rowLtcg = mapping.ltcg_112a ? parseInrNumber(row[mapping.ltcg_112a]) : 0;
    const rowDiv = mapping.dividend ? parseInrNumber(row[mapping.dividend]) : 0;
    const rowBuy = mapping.buy_value ? parseInrNumber(row[mapping.buy_value]) : 0;
    const rowSell = mapping.sell_value ? parseInrNumber(row[mapping.sell_value]) : 0;
    const rowFmv = mapping.fmv_31jan2018 ? parseInrNumber(row[mapping.fmv_31jan2018]) : 0;

    if (OUT_OF_SCOPE_SEGMENT_REGEX.test(segmentRaw)) {
      const magnitude = round2(Math.abs(rowStcg) + Math.abs(rowLtcg) + Math.abs(rowSell));
      if (magnitude > 0) {
        outOfScopeSegments.push({ segment: segmentRaw, amount_inr: magnitude });
      }
      continue;
    }

    stcg += rowStcg;
    ltcg += rowLtcg;
    dividend += rowDiv;
    buyValue += rowBuy;
    sellValue += rowSell;
    if (rowFmv > 0) hasGrandfathering = true;
  }

  return {
    doc_id: docId,
    doc_ids: [docId],
    source_file: sourceFile,
    detected_headers: headers,
    applied_mapping: mapping,
    stcg_111a_inr: round2(stcg),
    ltcg_112a_inr: round2(ltcg),
    equity_dividend_inr: round2(dividend),
    buy_value_inr: round2(buyValue),
    sell_value_inr: round2(sellValue),
    has_grandfathering_fmv: hasGrandfathering,
    out_of_scope_segments: outOfScopeSegments,
    row_count: rows.length,
  };
}

export function mergeBrokerTaxPnls(items: ParsedBrokerTaxPnl[]): ParsedBrokerTaxPnl {
  if (items.length === 0) {
    throw new Error('Cannot merge an empty list of Broker Tax P&L summaries.');
  }
  if (items.length === 1) {
    return items[0]!;
  }

  const headerSet = new Set<string>();
  const docIds: DocId[] = [];
  const sourceFiles: string[] = [];
  const outOfScopeSegments: OutOfScopeSegmentHit[] = [];
  let stcg = 0;
  let ltcg = 0;
  let dividend = 0;
  let buyValue = 0;
  let sellValue = 0;
  let rowCount = 0;
  let hasGrandfathering = false;

  for (const item of items) {
    docIds.push(...item.doc_ids);
    sourceFiles.push(item.source_file);
    for (const h of item.detected_headers) headerSet.add(h);
    stcg += item.stcg_111a_inr;
    ltcg += item.ltcg_112a_inr;
    dividend += item.equity_dividend_inr;
    buyValue += item.buy_value_inr;
    sellValue += item.sell_value_inr;
    rowCount += item.row_count;
    if (item.has_grandfathering_fmv) hasGrandfathering = true;
    outOfScopeSegments.push(...item.out_of_scope_segments);
  }

  return {
    doc_id: items[0]!.doc_id,
    doc_ids: docIds,
    source_file: sourceFiles.join(', '),
    detected_headers: Array.from(headerSet),
    applied_mapping: items[0]!.applied_mapping,
    stcg_111a_inr: round2(stcg),
    ltcg_112a_inr: round2(ltcg),
    equity_dividend_inr: round2(dividend),
    buy_value_inr: round2(buyValue),
    sell_value_inr: round2(sellValue),
    has_grandfathering_fmv: hasGrandfathering,
    out_of_scope_segments: outOfScopeSegments,
    row_count: rowCount,
  };
}
