import { describe, expect, it } from 'vitest';
import {
  lookupCy2025PeakAndClosingPrice,
  lookupRule115PriorMonthEndRate,
  parseSbiTtbrCsv,
  parseStockPricesCsv,
} from '../src/reference/sot.js';

const SAMPLE_TTBR_CSV = `date,currency,tt_buy_rate,source
2024-12-30,USD,84.90,Synthetic Test Fixture
2025-01-31,USD,86.10,Synthetic Test Fixture
2025-02-27,USD,86.75,Synthetic Test Fixture
2025-12-31,USD,87.40,Synthetic Test Fixture
`;

const SAMPLE_STOCK_CSV = `date,ticker,currency,close_usd,high_usd,source
2025-01-02,ACME,USD,100.00,101.50,Synthetic Test Fixture
2025-06-15,ACME,USD,142.20,148.90,Synthetic Test Fixture
2025-12-30,ACME,USD,136.50,137.10,Synthetic Test Fixture
2026-01-05,ACME,USD,199.00,205.00,Synthetic Test Fixture
`;

describe('SOT CSV parsers & lookups', () => {
  it('parses USD SBI TTBR CSV and resolves Rule 115 prior-month-end rate', () => {
    const rows = parseSbiTtbrCsv(SAMPLE_TTBR_CSV);
    expect(rows).toHaveLength(4);

    // Event on 2025-03-10 uses last available date <= 2025-02-28 -> 2025-02-27
    const match = lookupRule115PriorMonthEndRate(rows, '2025-03-10');
    expect(match.target_month_end).toBe('2025-02-28');
    expect(match.matched_rate_date).toBe('2025-02-27');
    expect(match.tt_buy_rate).toBe(86.75);
  });

  it('rejects non-USD rows in SBI TTBR CSV', () => {
    const badCsv = `date,currency,tt_buy_rate,source\n2025-01-31,EUR,92.10,Bad`;
    expect(() => parseSbiTtbrCsv(badCsv)).toThrow(/Invalid SBI TTBR row 2/);
  });

  it('throws when no prior SBI TTBR rate exists rather than guessing', () => {
    const rows = parseSbiTtbrCsv(SAMPLE_TTBR_CSV);
    expect(() => lookupRule115PriorMonthEndRate(rows, '2024-12-15')).toThrow(/No USD SBI TTBR rate found/);
  });

  it('computes CY 2025 peak and closing USD prices ignoring 2026 rows', () => {
    const rows = parseStockPricesCsv(SAMPLE_STOCK_CSV);
    const summary = lookupCy2025PeakAndClosingPrice(rows, 'acme');
    expect(summary.ticker).toBe('ACME');
    expect(summary.peak_price_usd).toBe(148.9);
    expect(summary.peak_price_date).toBe('2025-06-15');
    expect(summary.peak_basis).toBe('high_usd');
    expect(summary.closing_price_usd).toBe(136.5);
    expect(summary.closing_price_date).toBe('2025-12-30');
  });

  it('rejects non-USD rows in US Stock Prices CSV', () => {
    const badCsv = `date,ticker,currency,close_usd,high_usd,source\n2025-01-02,ACME,GBP,80,82,Bad`;
    expect(() => parseStockPricesCsv(badCsv)).toThrow(/Invalid US Stock Prices row 2/);
  });
});
