import { describe, expect, it } from 'vitest';
import { createDefaultTaxEngineUserInputs, runAgentA } from '../src/agents/agentA.js';
import { createDemoEligibleGate0Answers, evaluateGate0 } from '../src/gates/gate0.js';
import { createDemoGate1Selection, createEmptyGate1Selection, evaluateGate1 } from '../src/gates/gate1.js';
import { evaluateGate2 } from '../src/gates/gate2.js';
import { parseAisJson } from '../src/parsers/ais.js';
import { parseBankInterestCsvOrJson } from '../src/parsers/bankInterest.js';
import { parseBrokerTaxPnlCsv } from '../src/parsers/brokerTaxPnl.js';
import { consolidateForm16s, parseForm16 } from '../src/parsers/form16.js';
import { parseMfCentralCsvOrJson } from '../src/parsers/mfcentral.js';
import { parsePriorItrCflJson } from '../src/parsers/priorItrCfl.js';
import { runCrossSourceReconciliation } from '../src/reconcile/discrepancies.js';

describe('Agent A & Gate 2 integration', () => {
  it('reconciles multi-employer Form 16s once, computes Old vs New, and flags Sec 234B/C', () => {
    const form16 = consolidateForm16s([
      parseForm16(
        JSON.stringify({
          employerName: 'Corp A',
          gross_salary_inr: 1500000,
          standard_deduction_inr: 75000,
          nps_80ccd2_inr: 80000,
          deduction_80c_inr: 150000,
          tds_deducted_inr: 150000,
        }),
        'DOC-002',
        'f16_a.json'
      ),
      parseForm16(
        JSON.stringify({
          employerName: 'Corp B',
          gross_salary_inr: 1350000,
          standard_deduction_inr: 75000,
          tds_deducted_inr: 150000,
        }),
        'DOC-003',
        'f16_b.json'
      ),
    ]);
    const bank = parseBankInterestCsvOrJson(
      `date,type,amount_inr,tds_inr\n2025-06-01,DIVIDEND,5000,500\n2026-03-31,SAVINGS_INTEREST,12000,0`,
      'DOC-004',
      'bank.csv'
    );
    const broker = parseBrokerTaxPnlCsv(
      `segment,stcg_111a_inr,ltcg_112a_inr,fmv_31jan2018\nDELIVERY,25000,150000,100`,
      'DOC-005',
      'pnl.csv'
    );
    const mfc = parseMfCentralCsvOrJson(
      `folio,scheme,fund_type,stcg_inr,ltcg_inr\nF1,Idx,EQUITY,0,40000`,
      'DOC-006',
      'mfc.csv'
    );
    const prior = parsePriorItrCflJson(
      JSON.stringify({
        prior_ay: 'AY_2025_26',
        filing_section: '139(1)',
        cfl_losses: [{ loss_ay: 'AY_2025_26', stcl_inr: 10000, ltcl_inr: 15000 }],
      }),
      'DOC-007',
      'prior.json'
    );

    const agentA = runAgentA({
      filingWindow: 'REVISED_139_5_BEFORE_DEC_31_2026',
      form16,
      bank,
      brokerTaxPnl: broker,
      mfCentral: mfc,
      priorCfl: prior,
      userInputs: createDefaultTaxEngineUserInputs(),
    });

    // Standard deduction capped once despite 2 Form 16s
    expect(agentA.new_regime.standard_deduction_inr).toBe(75000);
    expect(agentA.old_regime.standard_deduction_inr).toBe(50000);
    expect(agentA.taxes_paid.sec_234b_risk).toBe(true);
    expect(agentA.taxes_paid.sec_234c_risk).toBe(true);
    expect(agentA.advisories.some((a) => a.includes('Multiple employers'))).toBe(true);
    expect(agentA.advisories.some((a) => a.includes('grandfathering'))).toBe(true);
  });

  it('transitions Gate 2 across LOCKED_BY_GATE_0, LOCKED_BY_GATE_1, HARD_STOP, FROZEN_WITH_WARNINGS, and FROZEN', () => {
    const emptyReport = runCrossSourceReconciliation({ negativeDeclarations: [] });
    const g1Sel = createEmptyGate1Selection();

    // 1. Locked by Gate 0
    const locked0 = evaluateGate2({
      gate0SignOff: null,
      gate1SignOff: null,
      gate1Selection: g1Sel,
      discrepancyReport: emptyReport,
      agentAResult: null,
      filingWindow: 'TIMELY_139_1',
    });
    expect(locked0.status).toBe('LOCKED_BY_GATE_0');
    expect(locked0.signOff).toBeNull();

    // 2. Locked by Gate 1
    const g0 = evaluateGate0({
      answers: createDemoEligibleGate0Answers(),
      taskMode: 'CREATE_PREVIEW',
      filingWindow: 'TIMELY_139_1',
    });
    const locked1 = evaluateGate2({
      gate0SignOff: g0.signOff,
      gate1SignOff: null,
      gate1Selection: g1Sel,
      discrepancyReport: emptyReport,
      agentAResult: null,
      filingWindow: 'TIMELY_139_1',
    });
    expect(locked1.status).toBe('LOCKED_BY_GATE_1');

    // Mock ready Gate 1 sign-off using US equity selection
    const demoSel = createDemoGate1Selection();
    const readyG1SignOff = {
      gate: 'GATE_1' as const,
      assessment_year: 'AY_2026_27' as const,
      task_mode: 'CREATE_PREVIEW' as const,
      document_count: 5,
      negative_declarations_count: 3,
      document_index_sha256: 'a'.repeat(64),
    };

    // 3. Hard Stop
    const hardStopReport = runCrossSourceReconciliation({
      brokerTaxPnl: parseBrokerTaxPnlCsv(
        `segment,stcg_111a_inr,ltcg_112a_inr\nF&O,10000,0`,
        'DOC-004',
        'pnl.csv'
      ),
      negativeDeclarations: [],
    });
    const stopped = evaluateGate2({
      gate0SignOff: g0.signOff,
      gate1SignOff: readyG1SignOff,
      gate1Selection: demoSel,
      discrepancyReport: hardStopReport,
      agentAResult: null,
      filingWindow: 'TIMELY_139_1',
    });
    expect(stopped.status).toBe('HARD_STOP');
    expect(stopped.signOff).toBeNull();

    // 4. Frozen with warnings (RED discrepancy)
    const redReport = runCrossSourceReconciliation({
      ais: parseAisJson(
        JSON.stringify({ entries: [{ category: 'SALARY', reported_amount_inr: 1000000, tds_inr: 90000 }] }),
        'DOC-001',
        'ais.json'
      ),
      form16: consolidateForm16s([
        parseForm16(JSON.stringify({ gross_salary_inr: 1000000, tds_deducted_inr: 80000 }), 'DOC-002', 'f16.json'),
      ]),
      negativeDeclarations: [],
    });
    const frozenWarn = evaluateGate2({
      gate0SignOff: g0.signOff,
      gate1SignOff: readyG1SignOff,
      gate1Selection: demoSel,
      discrepancyReport: redReport,
      agentAResult: null,
      filingWindow: 'REVISED_139_5_BEFORE_DEC_31_2026',
    });
    expect(frozenWarn.status).toBe('FROZEN_WITH_WARNINGS');
    expect(frozenWarn.signOff?.has_warnings).toBe(true);
    expect(frozenWarn.revised_return_old_regime_warning).not.toBeNull();

    // 5. Frozen clean + Form 67 / Schedule FA marked PENDING_PHASE_5
    const frozen = evaluateGate2({
      gate0SignOff: g0.signOff,
      gate1SignOff: readyG1SignOff,
      gate1Selection: demoSel,
      discrepancyReport: emptyReport,
      agentAResult: null,
      filingWindow: 'TIMELY_139_1',
    });
    expect(frozen.status).toBe('FROZEN');
    expect(frozen.signOff?.canonical_data_sha256).toMatch(/^[a-f0-9]{64}$/);
    const form67 = frozen.schedules.find((s) => s.code === 'FORM_67');
    const schFa = frozen.schedules.find((s) => s.code === 'SCHEDULE_FA');
    expect(form67?.applicable).toBe(true);
    expect(form67?.completeness).toBe('PENDING_PHASE_5');
    expect(schFa?.applicable).toBe(true);
    expect(schFa?.completeness).toBe('PENDING_PHASE_5');
    expect(frozen.schedules.find((s) => s.code === 'SCHEDULE_TCS')?.applicable).toBe(true);
    expect(frozen.schedules.find((s) => s.code === 'SCHEDULE_EI')?.applicable).toBe(true);
    expect(evaluateGate1({ gate0SignOff: null, taskMode: 'CREATE_PREVIEW', selection: g1Sel, documents: [] }).status).toBe('LOCKED_BY_GATE_0');
  });

  it('offsets TCS credits, decouples Schedule AL at ₹1 Cr, and emits Rule 9D / 194-IB / Table F advisories', () => {
    const highEarner = runAgentA({
      filingWindow: 'TIMELY_139_1',
      form16: consolidateForm16s([
        parseForm16(
          JSON.stringify({
            gross_salary_inr: 6500000,
            standard_deduction_inr: 75000,
            nps_80ccd2_inr: 300000,
            tds_deducted_inr: 1500000,
          }),
          'DOC-002',
          'f16.json'
        ),
      ]),
      brokerTaxPnl: parseBrokerTaxPnlCsv(
        `segment,stcg_111a_inr,ltcg_112a_inr\nDELIVERY,50000,0`,
        'DOC-003',
        'pnl.csv'
      ),
      userInputs: {
        ...createDefaultTaxEngineUserInputs(),
        rent_paid_inr: 720000, // > ₹6L/yr -> Sec 194-IB alert
        tcs_paid_inr: 100000,
      },
    });

    expect(highEarner.taxes_paid.tcs_inr).toBe(100000);
    expect(highEarner.taxes_paid.total_taxes_paid_inr).toBe(1600000);
    expect(highEarner.schedule_al.applicable).toBe(false); // ~₹62L > ₹50L surcharge, <= ₹1 Cr AL
    expect(highEarner.advisories.some((a) => a.includes('Rule 9D'))).toBe(true);
    expect(highEarner.advisories.some((a) => a.includes('194-IB'))).toBe(true);
    expect(highEarner.advisories.some((a) => a.includes('Table F'))).toBe(true);

    const g0 = evaluateGate0({
      answers: createDemoEligibleGate0Answers(),
      taskMode: 'CREATE_PREVIEW',
      filingWindow: 'TIMELY_139_1',
    });
    const sel = createDemoGate1Selection();
    sel.toggles.total_income_above_50_lakh = 'yes';
    const g2Mid = evaluateGate2({
      gate0SignOff: g0.signOff,
      gate1SignOff: {
        gate: 'GATE_1',
        assessment_year: 'AY_2026_27',
        task_mode: 'CREATE_PREVIEW',
        document_count: 3,
        negative_declarations_count: 3,
        document_index_sha256: 'b'.repeat(64),
      },
      gate1Selection: sel,
      discrepancyReport: runCrossSourceReconciliation({ negativeDeclarations: [] }),
      agentAResult: highEarner,
      filingWindow: 'TIMELY_139_1',
    });
    const alRow = g2Mid.schedules.find((s) => s.code === 'SCHEDULE_AL');
    expect(alRow?.applicable).toBe(false);
    expect(alRow?.completeness).toBe('NOT_APPLICABLE');
  });
});
