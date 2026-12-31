import { describe, expect, it } from 'vitest';
import { createDemoEligibleGate0Answers, evaluateGate0 } from '../src/gates/gate0.js';
import {
  classifyLocalFile,
  createDemoGate1Selection,
  createEmptyGate1Selection,
  evaluateGate1,
  parseCachedGate1Selection,
} from '../src/gates/gate1.js';
import { sha256Hex } from '../src/utils/hash.js';

const ELIGIBLE_G0 = evaluateGate0({
  answers: createDemoEligibleGate0Answers(),
  taskMode: 'CREATE_PREVIEW',
  filingWindow: 'TIMELY_139_1',
}).signOff!;

const VALID_TTBR_CSV = `date,currency,tt_buy_rate,source
2024-12-30,USD,84.90,Synthetic
2025-12-31,USD,87.40,Synthetic
2026-03-31,USD,88.10,Synthetic
`;

const VALID_STOCK_CSV = `date,ticker,currency,close_usd,high_usd,source
2025-01-02,ACME,USD,100.00,101.50,Synthetic
2025-12-30,ACME,USD,136.50,137.10,Synthetic
`;

function makeDoc(fileName: string, seq: number, textContent?: string) {
  return classifyLocalFile({
    fileName,
    fileSizeBytes: textContent ? textContent.length : 1024,
    sha256: sha256Hex(textContent ?? fileName),
    textContent,
    sequenceNumber: seq,
    addedAt: '2026-12-31T12:00:00.000Z',
  });
}

describe('Gate 1 Document Checklist & Classifier', () => {
  it('locks Gate 1 when Gate 0 sign-off is missing', () => {
    const result = evaluateGate1({
      gate0SignOff: null,
      taskMode: 'CREATE_PREVIEW',
      selection: createEmptyGate1Selection(),
      documents: [],
    });
    expect(result.status).toBe('LOCKED_BY_GATE_0');
    expect(result.signOff).toBeNull();
  });

  it('generates negative declarations for inactive toggles', () => {
    const sel = createDemoGate1Selection();
    const result = evaluateGate1({
      gate0SignOff: ELIGIBLE_G0,
      taskMode: 'CREATE_PREVIEW',
      selection: sel,
      documents: [],
    });
    expect(result.negativeDeclarations.map((n) => n.toggleId)).toEqual([
      'has_multiple_employers',
      'has_prior_year_capital_losses',
      'total_income_above_50_lakh',
    ]);
  });

  it('requires 2 Form 16 documents when job switch / multiple employers is Yes', () => {
    const sel = createDemoGate1Selection();
    sel.toggles.has_multiple_employers = 'yes';
    const result = evaluateGate1({
      gate0SignOff: ELIGIBLE_G0,
      taskMode: 'CREATE_PREVIEW',
      selection: sel,
      documents: [makeDoc('form16_employer_a.pdf', 1)],
    });
    const form16Item = result.checklist.find((i) => i.category === 'FORM_16');
    expect(form16Item?.minCount).toBe(2);
    expect(form16Item?.actualCount).toBe(1);
    expect(form16Item?.status).toBe('MISSING');
  });

  it('rejects raw tradebooks with HARD_STOP', () => {
    const doc = makeDoc('zerodha_tradebook_fy2526.csv', 1, 'symbol,qty\nINFY,10');
    expect(doc.category).toBe('RAW_TRADEBOOK_REJECTED');

    const result = evaluateGate1({
      gate0SignOff: ELIGIBLE_G0,
      taskMode: 'CREATE_PREVIEW',
      selection: createDemoGate1Selection(),
      documents: [doc],
    });
    expect(result.status).toBe('HARD_STOP');
    expect(result.hardStops[0]?.code).toBe('RAW_TRADEBOOK');
  });

  it('validates USD SOT CSVs and hard-stops invalid non-USD SOT CSVs', () => {
    const validTtbr = makeDoc('rates.csv', 1, VALID_TTBR_CSV);
    expect(validTtbr.category).toBe('SOT_SBI_TTBR_USD_CSV');
    expect(validTtbr.sot_validation?.valid).toBe(true);
    expect(validTtbr.sot_validation?.row_count).toBe(3);

    const validStock = makeDoc('prices.csv', 2, VALID_STOCK_CSV);
    expect(validStock.category).toBe('SOT_US_STOCK_PRICES_CSV');
    expect(validStock.sot_validation?.valid).toBe(true);
    expect(validStock.sot_validation?.tickers).toEqual(['ACME']);

    const badTtbr = makeDoc(
      'bad_rates.csv',
      3,
      'date,currency,tt_buy_rate,source\n2025-01-31,EUR,91.0,Bad'
    );
    expect(badTtbr.category).toBe('SOT_SBI_TTBR_USD_CSV');
    expect(badTtbr.sot_validation?.valid).toBe(false);

    const result = evaluateGate1({
      gate0SignOff: ELIGIBLE_G0,
      taskMode: 'CREATE_PREVIEW',
      selection: createDemoGate1Selection(),
      documents: [badTtbr],
    });
    expect(result.status).toBe('HARD_STOP');
    expect(result.hardStops[0]?.code).toBe('INVALID_SOT_CSV');
  });

  it('reaches READY with deterministic document_index_sha256 for complete demo pack', () => {
    const docs = [
      makeDoc('ais_sample.json', 1, '{"assessment_year":"AY_2026_27","entries":[{"category":"SALARY","source_code":"TDS-192"}]}'),
      makeDoc('form16_fy2526.pdf', 2),
      makeDoc('bank_interest_fy2526.csv', 3),
      makeDoc('zerodha_tax_pnl_fy2526.xlsx', 4),
      makeDoc('mfcentral_cas_fy2526.pdf', 5),
      makeDoc('schwab_rsu_cy2025.csv', 6),
      makeDoc('sbi_ttbr_usd.csv', 7, VALID_TTBR_CSV),
      makeDoc('us_stock_prices.csv', 8, VALID_STOCK_CSV),
    ];

    const first = evaluateGate1({
      gate0SignOff: ELIGIBLE_G0,
      taskMode: 'CREATE_PREVIEW',
      selection: createDemoGate1Selection(),
      documents: docs,
    });
    const second = evaluateGate1({
      gate0SignOff: ELIGIBLE_G0,
      taskMode: 'CREATE_PREVIEW',
      selection: createDemoGate1Selection(),
      documents: docs,
    });

    expect(first.status).toBe('READY');
    expect(first.missingRequired).toHaveLength(0);
    expect(first.signOff).not.toBeNull();
    expect(first.signOff?.document_index_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(first.signOff?.document_index_sha256).toBe(second.signOff?.document_index_sha256);
  });

  it('validates cached Gate 1 toggle JSON safely', () => {
    const raw = JSON.stringify({
      version: 1,
      assessment_year: 'AY_2026_27',
      saved_at: '2026-12-31T12:00:00.000Z',
      selection: createDemoGate1Selection(),
    });
    expect(parseCachedGate1Selection(raw)).not.toBeNull();
    expect(parseCachedGate1Selection('bad')).toBeNull();
  });
});
