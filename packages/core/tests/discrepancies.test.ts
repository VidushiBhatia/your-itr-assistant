import { describe, expect, it } from 'vitest';
import { parseAisJson } from '../src/parsers/ais.js';
import { parseBankInterestCsvOrJson } from '../src/parsers/bankInterest.js';
import { mergeBrokerTaxPnls, parseBrokerTaxPnlCsv } from '../src/parsers/brokerTaxPnl.js';
import { consolidateForm16s, parseForm16 } from '../src/parsers/form16.js';
import { parseMfCentralCsvOrJson } from '../src/parsers/mfcentral.js';
import { parsePriorItrCflJson } from '../src/parsers/priorItrCfl.js';
import { runCrossSourceReconciliation } from '../src/reconcile/discrepancies.js';

describe('Cross-source discrepancy engine', () => {
  it('flags GREEN matches, YELLOW Bank > AIS, and counts accurately', () => {
    const ais = parseAisJson(
      JSON.stringify({
        assessment_year: 'AY_2026_27',
        entries: [
          { category: 'SALARY', reported_amount_inr: 2850000, tds_inr: 420000 },
          { category: 'SAVINGS_INTEREST', reported_amount_inr: 18450, tds_inr: 0 },
          { category: 'INDIAN_DIVIDEND', reported_amount_inr: 12500, tds_inr: 1250 },
          { category: 'EQUITY_STCG', reported_amount_inr: 45000, tds_inr: 0 },
          { category: 'EQUITY_LTCG_112A', reported_amount_inr: 195000, tds_inr: 0 },
          { category: 'MF_LTCG', reported_amount_inr: 64000, tds_inr: 0 },
        ],
      }),
      'DOC-001',
      'ais.json'
    );
    const form16 = consolidateForm16s([
      parseForm16(
        JSON.stringify({
          gross_salary_inr: 2850000,
          standard_deduction_inr: 75000,
          tds_deducted_inr: 420000,
        }),
        'DOC-002',
        'form16.json'
      ),
    ]);
    const bank = parseBankInterestCsvOrJson(
      `date,type,amount_inr,tds_inr\n2026-03-31,SAVINGS_INTEREST,19120,0\n2026-03-31,DIVIDEND,12500,1250`,
      'DOC-003',
      'bank.csv'
    );
    const broker = parseBrokerTaxPnlCsv(
      `segment,stcg_111a_inr,ltcg_112a_inr,dividend_inr\nDELIVERY,45000,195000,0`,
      'DOC-004',
      'pnl.csv'
    );
    const mfc = parseMfCentralCsvOrJson(
      `folio,scheme,fund_type,stcg_inr,ltcg_inr,dividend_inr\nF1,Idx,EQUITY,0,64000,0`,
      'DOC-005',
      'mfc.csv'
    );
    const cfl = parsePriorItrCflJson(
      JSON.stringify({
        prior_ay: 'AY_2025_26',
        filing_section: '139(1)',
        cfl_losses: [{ loss_ay: 'AY_2025_26', stcl_inr: 10000, ltcl_inr: 5000 }],
      }),
      'DOC-006',
      'prior.json'
    );

    const report = runCrossSourceReconciliation({
      ais,
      form16,
      bank,
      brokerTaxPnl: broker,
      mfCentral: mfc,
      priorCfl: cfl,
      negativeDeclarations: [],
    });

    expect(report.counts.hard_stop).toBe(0);
    expect(report.counts.red).toBe(0);
    expect(report.counts.yellow).toBe(1); // Bank > AIS by ₹670
    expect(report.counts.green).toBe(6);
    expect(report.has_blocking_issues).toBe(false);
    expect(report.items.find((i) => i.id === 'CHK-INT-01')?.delta_inr).toBe(-670);
  });

  it('flags RED on AIS > Bank, TDS mismatch, and Negative Declaration contradiction', () => {
    const ais = parseAisJson(
      JSON.stringify({
        entries: [
          { category: 'SALARY', reported_amount_inr: 1000000, tds_inr: 90000 },
          { category: 'SAVINGS_INTEREST', reported_amount_inr: 25000, tds_inr: 0 },
          { category: 'MF_LTCG', reported_amount_inr: 40000, tds_inr: 0 },
        ],
      }),
      'DOC-001',
      'ais.json'
    );
    const form16 = consolidateForm16s([
      parseForm16(
        JSON.stringify({ gross_salary_inr: 1000000, tds_deducted_inr: 80000 }),
        'DOC-002',
        'f16.json'
      ),
    ]);
    const bank = parseBankInterestCsvOrJson(
      `date,type,amount_inr\n2026-03-31,SAVINGS_INTEREST,10000`,
      'DOC-003',
      'bank.csv'
    );

    const report = runCrossSourceReconciliation({
      ais,
      form16,
      bank,
      negativeDeclarations: [
        {
          toggleId: 'has_indian_mutual_funds',
          title: 'Indian Mutual Funds',
          statement: 'Declared zero MF sales.',
        },
      ],
    });

    expect(report.has_blocking_issues).toBe(true);
    expect(report.items.find((i) => i.id === 'CHK-TDS-01')?.severity).toBe('RED');
    expect(report.items.find((i) => i.id === 'CHK-INT-01')?.severity).toBe('RED');
    expect(report.items.find((i) => i.id === 'CHK-NEG-MF')?.severity).toBe('RED');
  });

  it('flags HARD_STOP for out-of-scope F&O segment in Broker Tax P&L', () => {
    const broker = parseBrokerTaxPnlCsv(
      `segment,stcg_111a_inr,ltcg_112a_inr\nINTRADAY,5000,0`,
      'DOC-004',
      'pnl.csv'
    );
    const report = runCrossSourceReconciliation({
      brokerTaxPnl: broker,
      negativeDeclarations: [],
    });
    expect(report.counts.hard_stop).toBe(1);
    expect(report.has_blocking_issues).toBe(true);
    expect(report.items[0]?.id).toBe('CHK-EQ-STOP');
  });

  it('propagates merged multi-broker doc_ids into CHK-EQ-01 and CHK-DIV-01', () => {
    const ais = parseAisJson(
      JSON.stringify({
        entries: [
          { category: 'INDIAN_DIVIDEND', reported_amount_inr: 3000, tds_inr: 0 },
          { category: 'EQUITY_STCG', reported_amount_inr: 20000, tds_inr: 0 },
          { category: 'EQUITY_LTCG_112A', reported_amount_inr: 80000, tds_inr: 0 },
        ],
      }),
      'DOC-001',
      'ais.json'
    );
    const broker = mergeBrokerTaxPnls([
      parseBrokerTaxPnlCsv(
        `segment,stcg_111a_inr,ltcg_112a_inr,dividend_inr\nDELIVERY,12000,50000,2000`,
        'DOC-002',
        'broker_a.csv'
      ),
      parseBrokerTaxPnlCsv(
        `segment,stcg_111a_inr,ltcg_112a_inr,dividend_inr\nDELIVERY,8000,30000,1000`,
        'DOC-003',
        'broker_b.csv'
      ),
    ]);

    const report = runCrossSourceReconciliation({
      ais,
      brokerTaxPnl: broker,
      negativeDeclarations: [],
    });

    const divCheck = report.items.find((i) => i.id === 'CHK-DIV-01');
    const eqCheck = report.items.find((i) => i.id === 'CHK-EQ-01');
    expect(divCheck?.severity).toBe('GREEN');
    expect(divCheck?.source_b_doc_ids).toEqual(['DOC-002', 'DOC-003']);
    expect(eqCheck?.severity).toBe('GREEN');
    expect(eqCheck?.source_b_doc_ids).toEqual(['DOC-002', 'DOC-003']);
  });
});
