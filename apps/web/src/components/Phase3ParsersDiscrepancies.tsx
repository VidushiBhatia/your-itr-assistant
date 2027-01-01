import {
  formatInr,
  type BrokerTaxPnlColumnMapping,
  type ConsolidatedForm16Summary,
  type DiscrepancyReport,
  type ParsedAisSummary,
  type ParsedBankSummary,
  type ParsedBrokerTaxPnl,
  type ParsedMfCentralSummary,
  type ParsedPriorItrCfl,
} from '@itr-copilot/core';

export interface ManualForm16Input {
  gross_salary_inr: number;
  perquisites_17_2_inr: number;
  hra_exempt_10_13a_inr: number;
  standard_deduction_inr: number;
  professional_tax_inr: number;
  nps_80ccd2_inr: number;
  deduction_80c_inr: number;
  deduction_80d_inr: number;
  tds_deducted_inr: number;
}

interface Phase3Props {
  ais: ParsedAisSummary | null;
  form16: ConsolidatedForm16Summary | null;
  bank: ParsedBankSummary | null;
  brokerTaxPnl: ParsedBrokerTaxPnl | null;
  mfCentral: ParsedMfCentralSummary | null;
  priorCfl: ParsedPriorItrCfl | null;
  parseErrors: string[];
  hasBinaryForm16: boolean;
  manualForm16: ManualForm16Input;
  onManualForm16Change: (next: ManualForm16Input) => void;
  brokerCustomMapping: BrokerTaxPnlColumnMapping;
  onBrokerMappingChange: (next: BrokerTaxPnlColumnMapping) => void;
  report: DiscrepancyReport;
  onLoadDemoPack: () => void;
  onExplainWithFreeAi: () => void;
  onGoToGate1: () => void;
  onContinueToPhase4: () => void;
}

const SEVERITY_BADGE_CLASS = {
  GREEN: 'badge-green',
  YELLOW: 'badge-yellow',
  RED: 'badge-red',
  HARD_STOP: 'badge-red',
} as const;

export default function Phase3ParsersDiscrepancies({
  ais,
  form16,
  bank,
  brokerTaxPnl,
  mfCentral,
  priorCfl,
  parseErrors,
  hasBinaryForm16,
  manualForm16,
  onManualForm16Change,
  brokerCustomMapping,
  onBrokerMappingChange,
  report,
  onLoadDemoPack,
  onExplainWithFreeAi,
  onGoToGate1,
  onContinueToPhase4,
}: Phase3Props) {
  const hasAnyParsed = Boolean(ais || form16 || bank || brokerTaxPnl || mfCentral || priorCfl);

  const updateManualField = (key: keyof ManualForm16Input, rawVal: string) => {
    const num = Number(rawVal);
    onManualForm16Change({
      ...manualForm16,
      [key]: Number.isFinite(num) && num >= 0 ? num : 0,
    });
  };

  return (
    <div className="phase3-container">
      <section className="card">
        <div className="gate0-header">
          <div>
            <h2>Phase 3 — Local Parsers &amp; Cross-Source Discrepancy Engine</h2>
            <p className="muted" style={{ margin: 0 }}>
              Every dropped JSON/CSV is parsed strictly inside browser memory and reconciled across{' '}
              <code>AIS/TIS</code>, <code>Form 16</code>, bank statements, broker <strong>Tax P&amp;L</strong>,{' '}
              <strong>MFCentral</strong>, and <strong>Schedule CFL</strong>.
            </p>
          </div>
          <div className="badges">
            <span className="badge badge-green">Green: {report.counts.green}</span>
            <span className="badge badge-yellow">Yellow: {report.counts.yellow}</span>
            <span className="badge badge-red">
              Red: {report.counts.red} · Stop: {report.counts.hard_stop}
            </span>
          </div>
        </div>

        <div className="link-row no-print">
          <button type="button" className="btn btn-primary" onClick={onLoadDemoPack}>
            Load Full Synthetic Demo Pack
          </button>
          <button type="button" className="btn" onClick={onGoToGate1}>
            ← Back to Documents (Gate 1)
          </button>
          {report.items.length > 0 && (
            <button type="button" className="btn" onClick={onExplainWithFreeAi}>
              Explain Discrepancies with Free AI (Redacted) →
            </button>
          )}
          <button type="button" className="btn btn-primary" onClick={onContinueToPhase4}>
            Continue to Rules &amp; Tax Engine (Gate 2) →
          </button>
        </div>
      </section>

      {parseErrors.length > 0 && (
        <section className="card verdict-card verdict-stop" role="alert">
          <h3>Parse Warnings / Errors</h3>
          <ul className="checklist">
            {parseErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </section>
      )}

      {!hasAnyParsed && (
        <section className="card verdict-card verdict-neutral">
          <h3>No Parseable Indian Source Documents Loaded Yet</h3>
          <p className="muted" style={{ marginBottom: 0 }}>
            Drop JSON/CSV files in <strong>2. Documents (Gate 1)</strong> or click{' '}
            <strong>Load Full Synthetic Demo Pack</strong> above to preview every parser and cross-source discrepancy
            check live.
          </p>
        </section>
      )}

      {hasBinaryForm16 && (
        <section className="card">
          <h3>Confirm Binary Form 16 PDF Totals (Local Memory Only)</h3>
          <p className="muted" style={{ marginTop: 0 }}>
            Zero heavy PDF binary parsers are bundled in v1. Enter the key summary totals from your Form 16 PDF so
            cross-source checks against AIS run accurately.
          </p>
          <div className="manual-form-grid">
            <label className="field-stack">
              <span>Gross Salary (₹)</span>
              <input
                type="number"
                className="text-input"
                value={manualForm16.gross_salary_inr}
                onChange={(e) => updateManualField('gross_salary_inr', e.target.value)}
              />
            </label>
            <label className="field-stack">
              <span>Sec 17(2) RSU/ESPP Perquisites (₹)</span>
              <input
                type="number"
                className="text-input"
                value={manualForm16.perquisites_17_2_inr}
                onChange={(e) => updateManualField('perquisites_17_2_inr', e.target.value)}
              />
            </label>
            <label className="field-stack">
              <span>HRA Exempt u/s 10(13A) (₹)</span>
              <input
                type="number"
                className="text-input"
                value={manualForm16.hra_exempt_10_13a_inr}
                onChange={(e) => updateManualField('hra_exempt_10_13a_inr', e.target.value)}
              />
            </label>
            <label className="field-stack">
              <span>Standard Deduction (₹)</span>
              <input
                type="number"
                className="text-input"
                value={manualForm16.standard_deduction_inr}
                onChange={(e) => updateManualField('standard_deduction_inr', e.target.value)}
              />
            </label>
            <label className="field-stack">
              <span>Corporate NPS u/s 80CCD(2) (₹)</span>
              <input
                type="number"
                className="text-input"
                value={manualForm16.nps_80ccd2_inr}
                onChange={(e) => updateManualField('nps_80ccd2_inr', e.target.value)}
              />
            </label>
            <label className="field-stack">
              <span>Professional Tax u/s 16(iii) (₹)</span>
              <input
                type="number"
                className="text-input"
                value={manualForm16.professional_tax_inr}
                onChange={(e) => updateManualField('professional_tax_inr', e.target.value)}
              />
            </label>
            <label className="field-stack">
              <span>Deduction u/s 80C (₹)</span>
              <input
                type="number"
                className="text-input"
                value={manualForm16.deduction_80c_inr}
                onChange={(e) => updateManualField('deduction_80c_inr', e.target.value)}
              />
            </label>
            <label className="field-stack">
              <span>Deduction u/s 80D (₹)</span>
              <input
                type="number"
                className="text-input"
                value={manualForm16.deduction_80d_inr}
                onChange={(e) => updateManualField('deduction_80d_inr', e.target.value)}
              />
            </label>
            <label className="field-stack">
              <span>TDS Deducted u/s 192 (₹)</span>
              <input
                type="number"
                className="text-input"
                value={manualForm16.tds_deducted_inr}
                onChange={(e) => updateManualField('tds_deducted_inr', e.target.value)}
              />
            </label>
          </div>
        </section>
      )}

      {brokerTaxPnl && (
        <section className="card">
          <details>
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
              Generic Broker Tax P&amp;L CSV Column Mapper ({brokerTaxPnl.source_file})
            </summary>
            <p className="muted" style={{ marginTop: 8 }}>
              Override detected CSV column headers below if your broker uses non-standard names. Changes re-run
              reconciliation immediately.
            </p>
            <div className="manual-form-grid">
              {(['segment', 'stcg_111a', 'ltcg_112a', 'dividend', 'fmv_31jan2018'] as const).map((field) => (
                <label key={field} className="field-stack">
                  <span>{field}</span>
                  <select
                    className="text-input"
                    value={brokerCustomMapping[field] ?? brokerTaxPnl.applied_mapping[field] ?? ''}
                    onChange={(e) =>
                      onBrokerMappingChange({
                        ...brokerCustomMapping,
                        [field]: e.target.value || undefined,
                      })
                    }
                  >
                    <option value="">(Unmapped)</option>
                    {brokerTaxPnl.detected_headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </details>
        </section>
      )}

      {hasAnyParsed && (
        <section className="card">
          <h3>Parsed Canonical Source Totals</h3>
          <div className="parsed-grid">
            {ais && (
              <div className="checklist-card">
                <div className="checklist-card-head">
                  <strong>AIS JSON</strong>
                  <code>{ais.doc_id}</code>
                </div>
                <div className="kv-list">
                  <div><span>Salary:</span> <strong>{formatInr(ais.salary_inr)}</strong></div>
                  <div><span>Salary TDS:</span> <strong>{formatInr(ais.salary_tds_inr)}</strong></div>
                  <div><span>Savings + FD Int.:</span> <strong>{formatInr(ais.savings_interest_inr + ais.fd_interest_inr)}</strong></div>
                  <div><span>Dividends:</span> <strong>{formatInr(ais.indian_dividend_inr)}</strong></div>
                  <div><span>Equity CG:</span> <strong>{formatInr(ais.equity_stcg_inr + ais.equity_ltcg_112a_inr)}</strong></div>
                  <div><span>MF CG:</span> <strong>{formatInr(ais.mf_stcg_inr + ais.mf_ltcg_inr)}</strong></div>
                </div>
              </div>
            )}

            {form16 && form16.employer_count > 0 && (
              <div className="checklist-card">
                <div className="checklist-card-head">
                  <strong>Form 16 ({form16.employer_count} employer{form16.employer_count > 1 ? 's' : ''})</strong>
                  <code>{form16.doc_ids.join(', ')}</code>
                </div>
                <div className="kv-list">
                  <div><span>Gross Salary:</span> <strong>{formatInr(form16.gross_salary_inr)}</strong></div>
                  <div><span>Sec 17(2) Perqs:</span> <strong>{formatInr(form16.perquisites_17_2_inr)}</strong></div>
                  <div><span>Simple HRA:</span> <strong>{formatInr(form16.hra_exempt_10_13a_inr)}</strong></div>
                  <div><span>NPS 80CCD(2):</span> <strong>{formatInr(form16.nps_80ccd2_inr)}</strong></div>
                  <div><span>TDS Deducted:</span> <strong>{formatInr(form16.tds_deducted_inr)}</strong></div>
                </div>
              </div>
            )}

            {bank && (
              <div className="checklist-card">
                <div className="checklist-card-head">
                  <strong>Bank Interest &amp; Dividends</strong>
                  <code>{bank.doc_ids.join(', ')}</code>
                </div>
                <div className="kv-list">
                  <div><span>Savings Int.:</span> <strong>{formatInr(bank.savings_interest_inr)}</strong></div>
                  <div><span>FD / RD Int.:</span> <strong>{formatInr(bank.fd_rd_interest_inr)}</strong></div>
                  <div><span>Dividends:</span> <strong>{formatInr(bank.indian_dividend_inr)}</strong></div>
                  <div><span>TDS:</span> <strong>{formatInr(bank.tds_inr)}</strong></div>
                  <div><span>Q1 / Q2 / Q3:</span> <span className="muted">{formatInr(bank.dividend_quarters.Q1_APR_JUN15)} / {formatInr(bank.dividend_quarters.Q2_JUN16_SEP15)} / {formatInr(bank.dividend_quarters.Q3_SEP16_DEC15)}</span></div>
                  <div><span>Q4 / Q5:</span> <span className="muted">{formatInr(bank.dividend_quarters.Q4_DEC16_MAR15)} / {formatInr(bank.dividend_quarters.Q5_MAR16_MAR31)}</span></div>
                </div>
              </div>
            )}

            {brokerTaxPnl && (
              <div className="checklist-card">
                <div className="checklist-card-head">
                  <strong>Broker Tax P&amp;L</strong>
                  <code>{brokerTaxPnl.doc_ids.join(', ')}</code>
                </div>
                <div className="kv-list">
                  <div><span>STCG 111A:</span> <strong>{formatInr(brokerTaxPnl.stcg_111a_inr)}</strong></div>
                  <div><span>LTCG 112A:</span> <strong>{formatInr(brokerTaxPnl.ltcg_112a_inr)}</strong></div>
                  <div><span>Equity Dividends:</span> <strong>{formatInr(brokerTaxPnl.equity_dividend_inr)}</strong></div>
                  <div><span>Grandfathering FMV:</span> <strong>{brokerTaxPnl.has_grandfathering_fmv ? 'Yes' : 'No'}</strong></div>
                </div>
              </div>
            )}

            {mfCentral && (
              <div className="checklist-card">
                <div className="checklist-card-head">
                  <strong>MFCentral ({mfCentral.folio_count} folios)</strong>
                  <code>{mfCentral.doc_ids.join(', ')}</code>
                </div>
                <div className="kv-list">
                  <div><span>Equity STCG / LTCG:</span> <strong>{formatInr(mfCentral.equity_stcg_inr)} / {formatInr(mfCentral.equity_ltcg_112a_inr)}</strong></div>
                  <div><span>Debt STCG / LTCG:</span> <strong>{formatInr(mfCentral.debt_other_stcg_inr)} / {formatInr(mfCentral.debt_other_ltcg_inr)}</strong></div>
                  <div><span>MF Dividends:</span> <strong>{formatInr(mfCentral.dividend_inr)}</strong></div>
                </div>
              </div>
            )}

            {priorCfl && (
              <div className="checklist-card">
                <div className="checklist-card-head">
                  <strong>Schedule CFL ({priorCfl.prior_ay})</strong>
                  <code>{priorCfl.doc_id}</code>
                </div>
                <div className="kv-list">
                  <div><span>Filing Section:</span> <strong>{priorCfl.filing_section}</strong></div>
                  <div><span>Eligible STCL:</span> <strong>{formatInr(priorCfl.eligible_stcl_total_inr)}</strong></div>
                  <div><span>Eligible LTCL:</span> <strong>{formatInr(priorCfl.eligible_ltcl_total_inr)}</strong></div>
                  <div><span>Expired (&gt;8 AYs):</span> <strong>{formatInr(priorCfl.expired_total_inr)}</strong></div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {report.items.length > 0 && (
        <section className="card">
          <h3>Cross-Source Discrepancy Matrix (Tolerance: ±{formatInr(report.tolerance_inr)})</h3>
          <div className="table-scroll">
            <table className="scope-table">
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Check</th>
                  <th>Source A</th>
                  <th>Source B</th>
                  <th>Delta</th>
                  <th>Explanation &amp; Recommended Action</th>
                </tr>
              </thead>
              <tbody>
                {report.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <span className={`badge ${SEVERITY_BADGE_CLASS[item.severity]}`}>
                        {item.severity}
                      </span>
                      {item.ais_feedback_candidate && (
                        <div style={{ marginTop: 4 }}>
                          <span className="badge badge-neutral">AIS Feedback?</span>
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>{item.title}</strong>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        {item.id} · {item.area}
                      </div>
                    </td>
                    <td>
                      {item.source_a_value_inr !== null ? (
                        <strong>{formatInr(item.source_a_value_inr)}</strong>
                      ) : (
                        '—'
                      )}
                      <div className="muted" style={{ fontSize: '0.76rem' }}>
                        {item.source_a_label}
                        {item.source_a_doc_ids.length > 0 ? ` (${item.source_a_doc_ids.join(', ')})` : ''}
                      </div>
                    </td>
                    <td>
                      {item.source_b_value_inr !== null ? (
                        <strong>{formatInr(item.source_b_value_inr)}</strong>
                      ) : (
                        '—'
                      )}
                      <div className="muted" style={{ fontSize: '0.76rem' }}>
                        {item.source_b_label}
                        {item.source_b_doc_ids.length > 0 ? ` (${item.source_b_doc_ids.join(', ')})` : ''}
                      </div>
                    </td>
                    <td>
                      {item.delta_inr !== null ? (
                        <strong>{formatInr(item.delta_inr)}</strong>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td>
                      <div>{item.explanation}</div>
                      <div className="muted" style={{ fontSize: '0.8rem', marginTop: 4 }}>
                        <strong>Action:</strong> {item.recommended_action}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
