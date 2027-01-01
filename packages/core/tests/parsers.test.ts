import { describe, expect, it } from 'vitest';
import { parseAisJson } from '../src/parsers/ais.js';
import { parseBankInterestCsvOrJson } from '../src/parsers/bankInterest.js';
import { mergeBrokerTaxPnls, parseBrokerTaxPnlCsv } from '../src/parsers/brokerTaxPnl.js';
import { bucketDividendQuarter, parseInrNumber } from '../src/parsers/csv.js';
import { consolidateForm16s, parseForm16 } from '../src/parsers/form16.js';
import { mergeMfCentralSummaries, parseMfCentralCsvOrJson } from '../src/parsers/mfcentral.js';
import { parsePriorItrCflJson } from '../src/parsers/priorItrCfl.js';

describe('CSV / INR helpers', () => {
  it('parses Indian formatted currency and parenthesized negatives', () => {
    expect(parseInrNumber('₹12,34,567.50')).toBe(1234567.5);
    expect(parseInrNumber('(5,200)')).toBe(-5200);
    expect(parseInrNumber('—')).toBe(0);
  });

  it('buckets dividends into exact Sec 234C quarters', () => {
    expect(bucketDividendQuarter('2025-05-10')).toBe('Q1_APR_JUN15');
    expect(bucketDividendQuarter('2025-07-01')).toBe('Q2_JUN16_SEP15');
    expect(bucketDividendQuarter('2025-11-20')).toBe('Q3_SEP16_DEC15');
    expect(bucketDividendQuarter('2026-02-14')).toBe('Q4_DEC16_MAR15');
    expect(bucketDividendQuarter('2026-03-22')).toBe('Q5_MAR16_MAR31');
  });
});

describe('Phase 3 local parsers', () => {
  it('parses synthetic AIS JSON totals accurately', () => {
    const json = JSON.stringify({
      assessment_year: 'AY_2026_27',
      entries: [
        { category: 'SALARY', reported_amount_inr: 2850000, tds_inr: 420000 },
        { category: 'SAVINGS_INTEREST', reported_amount_inr: 18450, tds_inr: 0 },
        { category: 'FD_INTEREST', reported_amount_inr: 32000, tds_inr: 3200 },
        { category: 'INDIAN_DIVIDEND', reported_amount_inr: 12500, tds_inr: 1250 },
        { category: 'EQUITY_STCG', reported_amount_inr: 45000, tds_inr: 0 },
        { category: 'EQUITY_LTCG_112A', reported_amount_inr: 195000, tds_inr: 0 },
        { category: 'MF_LTCG', reported_amount_inr: 64000, tds_inr: 0 },
      ],
    });
    const out = parseAisJson(json, 'DOC-001', 'ais.json');
    expect(out.salary_inr).toBe(2850000);
    expect(out.salary_tds_inr).toBe(420000);
    expect(out.savings_interest_inr).toBe(18450);
    expect(out.fd_interest_inr).toBe(32000);
    expect(out.indian_dividend_inr).toBe(12500);
    expect(out.equity_stcg_inr).toBe(45000);
    expect(out.equity_ltcg_112a_inr).toBe(195000);
    expect(out.mf_ltcg_inr).toBe(64000);
    expect(out.entry_count).toBe(7);
  });

  it('consolidates multiple Form 16 employers and flags duplicate standard deduction', () => {
    const emp1 = parseForm16(
      JSON.stringify({
        employerName: 'Corp A',
        gross_salary_inr: 1500000,
        standard_deduction_inr: 75000,
        tds_deducted_inr: 180000,
      }),
      'DOC-002',
      'form16_a.json'
    );
    const emp2 = parseForm16(
      JSON.stringify({
        employerName: 'Corp B',
        gross_salary_inr: 1350000,
        standard_deduction_inr: 75000,
        tds_deducted_inr: 240000,
      }),
      'DOC-003',
      'form16_b.json'
    );
    const combined = consolidateForm16s([emp1, emp2]);
    expect(combined.employer_count).toBe(2);
    expect(combined.gross_salary_inr).toBe(2850000);
    expect(combined.tds_deducted_inr).toBe(420000);
    expect(combined.combined_standard_deduction_claimed_inr).toBe(150000);
    expect(combined.duplicate_standard_deduction_risk).toBe(true);
  });

  it('parses bank interest & quarterly dividend CSV', () => {
    const csv = `date,type,amount_inr,tds_inr
2025-05-12,DIVIDEND,4000,0
2026-03-20,DIVIDEND,8500,850
2026-03-31,SAVINGS_INTEREST,19120,0
2026-03-31,FD_INTEREST,32000,3200
`;
    const out = parseBankInterestCsvOrJson(csv, 'DOC-004', 'bank.csv');
    expect(out.savings_interest_inr).toBe(19120);
    expect(out.fd_rd_interest_inr).toBe(32000);
    expect(out.indian_dividend_inr).toBe(12500);
    expect(out.dividend_quarters.Q1_APR_JUN15).toBe(4000);
    expect(out.dividend_quarters.Q5_MAR16_MAR31).toBe(8500);
  });

  it('supports custom broker Tax P&L column mapping and flags F&O / Intraday segments', () => {
    const csv = `grp,short_gain,long_gain,div_amt,grand_fmv
DELIVERY,45000,195000,0,120
F&O,12000,0,0,0
`;
    const out = parseBrokerTaxPnlCsv(csv, 'DOC-005', 'taxpnl.csv', {
      segment: 'grp',
      stcg_111a: 'short_gain',
      ltcg_112a: 'long_gain',
      dividend: 'div_amt',
      fmv_31jan2018: 'grand_fmv',
    });
    expect(out.stcg_111a_inr).toBe(45000);
    expect(out.ltcg_112a_inr).toBe(195000);
    expect(out.has_grandfathering_fmv).toBe(true);
    expect(out.out_of_scope_segments).toEqual([{ segment: 'F&O', amount_inr: 12000 }]);
  });

  it('parses MFCentral CSV with equity vs debt classification', () => {
    const csv = `folio,scheme,fund_type,stcg_inr,ltcg_inr,dividend_inr,tds_inr
F101,Nifty 50 Index,EQUITY,0,64000,0,0
F202,Short Duration Fund,DEBT,8500,0,1200,0
`;
    const out = parseMfCentralCsvOrJson(csv, 'DOC-006', 'mfcentral.csv');
    expect(out.folio_count).toBe(2);
    expect(out.equity_ltcg_112a_inr).toBe(64000);
    expect(out.debt_other_stcg_inr).toBe(8500);
    expect(out.dividend_inr).toBe(1200);
  });

  it('enforces 8-year expiry and belated 139(4) forfeiture on Schedule CFL', () => {
    const timelyJson = JSON.stringify({
      prior_ay: 'AY_2025_26',
      filing_section: '139(1)',
      cfl_losses: [
        { loss_ay: 'AY_2025_26', stcl_inr: 15000, ltcl_inr: 25000 },
        { loss_ay: 'AY_2017_18', stcl_inr: 10000, ltcl_inr: 0 }, // 9 years old -> expired
      ],
    });
    const timely = parsePriorItrCflJson(timelyJson, 'DOC-007', 'prior.json');
    expect(timely.eligible_stcl_total_inr).toBe(15000);
    expect(timely.eligible_ltcl_total_inr).toBe(25000);
    expect(timely.expired_total_inr).toBe(10000);
    expect(timely.belated_forfeiture_risk).toBe(false);

    const belatedJson = JSON.stringify({
      prior_ay: 'AY_2025_26',
      filing_section: '139(4)',
      cfl_losses: [{ loss_ay: 'AY_2025_26', stcl_inr: 20000, ltcl_inr: 0 }],
    });
    const belated = parsePriorItrCflJson(belatedJson, 'DOC-008', 'prior_belated.json');
    expect(belated.belated_forfeiture_risk).toBe(true);
    expect(belated.eligible_stcl_total_inr).toBe(0);
  });

  it('extracts plain-text Form 16 fields accurately without regex precedence or 80CCD/80DD collisions', () => {
    const text = `
      Gross Salary: Rs. 24,50,000.00
      Perquisites u/s 17(2): 3,00,000
      House Rent Allowance exempt u/s 10(13A): 1,80,000
      Standard Deduction: 50,000
      Tax on Employment: 2,400
      Deduction u/s 80CCD(2): 1,44,000
      Deduction u/s 80DD: 75,000
      Deduction u/s 80C: 1,50,000
      Deduction u/s 80D: 25,000
      Total Tax Deducted: 3,20,500
    `;
    const out = parseForm16(text, 'DOC-009', 'form16_plain.txt');
    expect(out.confidence).toBe('parsed_review');
    expect(out.gross_salary_inr).toBe(2450000);
    expect(out.perquisites_17_2_inr).toBe(300000);
    expect(out.hra_exempt_10_13a_inr).toBe(180000);
    expect(out.standard_deduction_inr).toBe(50000);
    expect(out.professional_tax_inr).toBe(2400);
    expect(out.nps_80ccd2_inr).toBe(144000);
    expect(out.deduction_80c_inr).toBe(150000);
    expect(out.deduction_80d_inr).toBe(25000);
    expect(out.tds_deducted_inr).toBe(320500);
  });

  it('merges multiple Broker Tax P&L CSV summaries', () => {
    const brokerA = parseBrokerTaxPnlCsv(
      `segment,stcg_111a_inr,ltcg_112a_inr,dividend_inr,fmv_31jan2018\nDELIVERY,15000,100000,2000,150`,
      'DOC-010',
      'broker_a.csv'
    );
    const brokerB = parseBrokerTaxPnlCsv(
      `segment,stcg_111a_inr,ltcg_112a_inr,dividend_inr,buy_value_inr,sell_value_inr\nDELIVERY,5000,25000,500,10000,40000\nINTRADAY,3000,0,0,0,0`,
      'DOC-011',
      'broker_b.csv'
    );

    const merged = mergeBrokerTaxPnls([brokerA, brokerB]);
    expect(merged.doc_id).toBe('DOC-010');
    expect(merged.doc_ids).toEqual(['DOC-010', 'DOC-011']);
    expect(merged.source_file).toBe('broker_a.csv, broker_b.csv');
    expect(merged.stcg_111a_inr).toBe(20000);
    expect(merged.ltcg_112a_inr).toBe(125000);
    expect(merged.equity_dividend_inr).toBe(2500);
    expect(merged.has_grandfathering_fmv).toBe(true);
    expect(merged.out_of_scope_segments).toEqual([{ segment: 'INTRADAY', amount_inr: 3000 }]);
    expect(merged.detected_headers).toContain('fmv_31jan2018');
    expect(merged.detected_headers).toContain('buy_value_inr');
    expect(merged.row_count).toBe(3);
  });

  it('merges multiple MFCentral CSV summaries', () => {
    const mfcA = parseMfCentralCsvOrJson(
      `folio,scheme,fund_type,stcg_inr,ltcg_inr,dividend_inr,tds_inr\nF101,Nifty 50,EQUITY,1000,40000,500,50`,
      'DOC-012',
      'cams.csv'
    );
    const mfcB = parseMfCentralCsvOrJson(
      `folio,scheme,fund_type,stcg_inr,ltcg_inr,dividend_inr,tds_inr\nF202,Liquid,DEBT,3000,2000,700,70`,
      'DOC-013',
      'kfintech.csv'
    );

    const merged = mergeMfCentralSummaries([mfcA, mfcB]);
    expect(merged.doc_id).toBe('DOC-012');
    expect(merged.doc_ids).toEqual(['DOC-012', 'DOC-013']);
    expect(merged.source_file).toBe('cams.csv, kfintech.csv');
    expect(merged.folio_count).toBe(2);
    expect(merged.scheme_count).toBe(2);
    expect(merged.equity_stcg_inr).toBe(1000);
    expect(merged.equity_ltcg_112a_inr).toBe(40000);
    expect(merged.debt_other_stcg_inr).toBe(3000);
    expect(merged.debt_other_ltcg_inr).toBe(2000);
    expect(merged.dividend_inr).toBe(1200);
    expect(merged.tds_inr).toBe(120);
    expect(merged.row_count).toBe(2);
  });

  it('flags share buyback segment as out-of-scope in Broker Tax P&L and routes non-debt Gold/Intl MF to Sec 112 bucket', () => {
    const buyback = parseBrokerTaxPnlCsv(
      `segment,stcg_111a_inr,ltcg_112a_inr,sell_value_inr\nDELIVERY,10000,0,50000\nBUYBACK,0,0,25000`,
      'DOC-014',
      'buyback_pnl.csv'
    );
    expect(buyback.out_of_scope_segments).toEqual([{ segment: 'BUYBACK', amount_inr: 25000 }]);

    const nonDebtMf = parseMfCentralCsvOrJson(
      `folio,scheme,fund_type,stcg_inr,ltcg_inr\nF303,Gold FoF,GOLD,0,35000\nF404,US Tech FoF,INTERNATIONAL,12000,18000`,
      'DOC-015',
      'gold_intl.csv'
    );
    expect(nonDebtMf.equity_ltcg_112a_inr).toBe(0);
    expect(nonDebtMf.debt_other_ltcg_inr).toBe(53000);
    expect(nonDebtMf.debt_other_stcg_inr).toBe(12000);
  });
});
