import { useState } from 'react';
import {
  AY_2026_27_RULES,
  formatInr,
  type AgentAResult,
  type Gate2Evaluation,
  type TaxEngineUserInputs,
} from '@itr-copilot/core';

interface Phase4Props {
  gate2: Gate2Evaluation;
  agentA: AgentAResult;
  userInputs: TaxEngineUserInputs;
  onUserInputsChange: (next: TaxEngineUserInputs) => void;
  hasAnySourceData: boolean;
  onLoadDemoPack: () => void;
  onGoToGate0: () => void;
  onGoToGate1: () => void;
  onGoToReconcile: () => void;
  onGoToAudit: () => void;
}

const GATE2_BADGE_MAP = {
  LOCKED_BY_GATE_0: { className: 'badge-neutral', label: 'Locked (Complete Gate 0)' },
  LOCKED_BY_GATE_1: { className: 'badge-neutral', label: 'Locked (Complete Gate 1)' },
  HARD_STOP: { className: 'badge-red', label: 'Hard Stop (CA Referral)' },
  FROZEN_WITH_WARNINGS: { className: 'badge-yellow', label: 'Frozen with Warnings' },
  FROZEN: { className: 'badge-green', label: 'Gate 2: Rules Frozen' },
} as const;

const COMPLETENESS_BADGE_MAP = {
  POPULATED: { className: 'badge-green', label: 'Populated' },
  REQUIRES_INPUT: { className: 'badge-yellow', label: 'Needs Input' },
  PENDING_PHASE_5: { className: 'badge-neutral', label: 'Phase 5' },
  NOT_APPLICABLE: { className: 'badge-neutral', label: 'N/A' },
} as const;

function parseNonNegNumber(raw: string): number {
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

export default function Phase4TaxEngine({
  gate2,
  agentA,
  userInputs,
  onUserInputsChange,
  hasAnySourceData,
  onLoadDemoPack,
  onGoToGate0,
  onGoToGate1,
  onGoToReconcile,
  onGoToAudit,
}: Phase4Props) {
  const [previewScheduleAl, setPreviewScheduleAl] = useState(false);

  const badge = GATE2_BADGE_MAP[gate2.status];
  const newR = agentA.new_regime;
  const oldR = agentA.old_regime;
  const cg = agentA.capital_gains;
  const showScheduleAl = agentA.schedule_al.applicable || previewScheduleAl;

  const updateField = <K extends keyof TaxEngineUserInputs>(
    key: K,
    value: TaxEngineUserInputs[K]
  ) => {
    onUserInputsChange({ ...userInputs, [key]: value });
  };

  const updateAlField = <K extends keyof TaxEngineUserInputs['schedule_al']>(
    key: K,
    value: TaxEngineUserInputs['schedule_al'][K]
  ) => {
    onUserInputsChange({
      ...userInputs,
      schedule_al: { ...userInputs.schedule_al, [key]: value },
    });
  };

  return (
    <div className="phase4-container">
      {/* Gate 2 Rule Freeze Summary */}
      <section className="card">
        <div className="gate0-header">
          <div>
            <h2>Phase 4 — Rule Freeze &amp; Deterministic Tax Engine (Gate 2 &amp; Agent A)</h2>
            <p className="muted" style={{ margin: 0 }}>
              Freezes <code>{gate2.rule_package_version}</code> (effective{' '}
              <code>{gate2.effective_date}</code>) and computes New vs Old Tax Regime, Schedule S/OS/CG/112A/CFL,
              Surcharge, and Schedule AL strictly inside browser memory.
            </p>
          </div>
          <span className={`badge ${badge.className}`}>{badge.label}</span>
        </div>

        <div className="signoff-box" style={{ borderColor: 'var(--border)', marginBottom: 10 }}>
          <div>
            <strong>Rule Package SHA-256:</strong>{' '}
            <code className="hash-text">{gate2.rule_package_sha256}</code>
          </div>
          <div>
            <strong>Canonical Data SHA-256:</strong>{' '}
            <code className="hash-text">{gate2.canonical_data_sha256}</code>
          </div>
          <div className="muted">
            Statutory sources: {AY_2026_27_RULES.statutory_sources.join(' · ')}
          </div>
        </div>

        {gate2.revised_return_old_regime_warning && (
          <div className="alert-banner alert-warning">{gate2.revised_return_old_regime_warning}</div>
        )}

        {gate2.blocking_reasons.length > 0 && (
          <div className="inline-stop-reason" role="alert" style={{ marginBottom: 10 }}>
            <strong>Gate 2 Not Yet Frozen:</strong>
            <ul className="checklist">
              {gate2.blocking_reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}

        {gate2.warnings.length > 0 && (
          <div className="alert-banner alert-warning">
            <strong>Warnings:</strong>
            <ul className="checklist">
              {gate2.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="link-row no-print">
          {!hasAnySourceData && (
            <button type="button" className="btn btn-primary" onClick={onLoadDemoPack}>
              Load Full Synthetic Demo Pack
            </button>
          )}
          {gate2.status === 'LOCKED_BY_GATE_0' && (
            <button type="button" className="btn" onClick={onGoToGate0}>
              ← Go to Gate 0
            </button>
          )}
          {gate2.status === 'LOCKED_BY_GATE_1' && (
            <button type="button" className="btn" onClick={onGoToGate1}>
              ← Go to Gate 1
            </button>
          )}
          <button type="button" className="btn" onClick={onGoToReconcile}>
            ← Back to Parse &amp; Reconcile
          </button>
          <button type="button" className="btn" onClick={onGoToAudit}>
            Preview Audit &amp; Dossier Tab →
          </button>
        </div>
      </section>

      {/* Optional Local Tax Engine Inputs */}
      <section className="card">
        <h3>Optional Inputs — Simple HRA, Deductions &amp; Taxes Paid (Browser Memory Only)</h3>
        <p className="muted" style={{ marginTop: 0 }}>
          Leave blank to use Form 16 / AIS / Bank values automatically. Entering <strong>Basic + DA</strong> unlocks
          exact Rule 2A HRA calculation and verifies the <code>14%</code> (New) / <code>10%</code> (Old){' '}
          <code>80CCD(2)</code> statutory cap.
        </p>

        <div className="manual-form-grid">
          <label className="field-stack">
            <span>Annual Basic + DA (₹)</span>
            <input
              type="number"
              className="text-input"
              value={userInputs.basic_plus_da_inr}
              onChange={(e) => updateField('basic_plus_da_inr', parseNonNegNumber(e.target.value))}
            />
          </label>
          <label className="field-stack">
            <span>HRA Received (₹)</span>
            <input
              type="number"
              className="text-input"
              value={userInputs.hra_received_inr}
              onChange={(e) => updateField('hra_received_inr', parseNonNegNumber(e.target.value))}
            />
          </label>
          <label className="field-stack">
            <span>Annual Rent Paid (₹)</span>
            <input
              type="number"
              className="text-input"
              value={userInputs.rent_paid_inr}
              onChange={(e) => updateField('rent_paid_inr', parseNonNegNumber(e.target.value))}
            />
          </label>
          <label className="field-stack">
            <span>City Type (HRA Rule 2A)</span>
            <select
              className="text-input"
              value={userInputs.is_metro ? 'metro' : 'non_metro'}
              onChange={(e) => updateField('is_metro', e.target.value === 'metro')}
            >
              <option value="metro">Metro — 50% (Mumbai/Delhi/Kolkata/Chennai)</option>
              <option value="non_metro">Non-Metro — 40% (incl. Bengaluru/Hyderabad/Pune)</option>
            </select>
          </label>
          <label className="field-stack">
            <span>LTA u/s 10(5) (₹, Old only)</span>
            <input
              type="number"
              className="text-input"
              value={userInputs.lta_10_5_inr}
              onChange={(e) => updateField('lta_10_5_inr', parseNonNegNumber(e.target.value))}
            />
          </label>
          <label className="field-stack">
            <span>NPS u/s 80CCD(1B) (₹, cap ₹50k)</span>
            <input
              type="number"
              className="text-input"
              value={userInputs.deduction_80ccd1b_inr}
              onChange={(e) => updateField('deduction_80ccd1b_inr', parseNonNegNumber(e.target.value))}
            />
          </label>
          <label className="field-stack">
            <span>80G Eligible Donations (₹, Old only)</span>
            <input
              type="number"
              className="text-input"
              value={userInputs.deduction_80g_inr}
              onChange={(e) => updateField('deduction_80g_inr', parseNonNegNumber(e.target.value))}
            />
          </label>
          <label className="field-stack">
            <span>TCS Paid (₹, Sched TCS — LRS/Car/Travel)</span>
            <input
              type="number"
              className="text-input"
              value={userInputs.tcs_paid_inr}
              onChange={(e) => updateField('tcs_paid_inr', parseNonNegNumber(e.target.value))}
            />
          </label>
          <label className="field-stack">
            <span>Advance Tax Paid (₹, Sched IT)</span>
            <input
              type="number"
              className="text-input"
              value={userInputs.advance_tax_paid_inr}
              onChange={(e) => updateField('advance_tax_paid_inr', parseNonNegNumber(e.target.value))}
            />
          </label>
          <label className="field-stack">
            <span>Self-Assessment Tax Paid (₹)</span>
            <input
              type="number"
              className="text-input"
              value={userInputs.self_assessment_tax_paid_inr}
              onChange={(e) => updateField('self_assessment_tax_paid_inr', parseNonNegNumber(e.target.value))}
            />
          </label>
        </div>

        {!agentA.schedule_al.applicable && (
          <div style={{ marginTop: 12 }}>
            <label className="field-inline" style={{ cursor: 'pointer', fontSize: '0.86rem' }}>
              <input
                type="checkbox"
                checked={previewScheduleAl}
                onChange={(e) => setPreviewScheduleAl(e.target.checked)}
              />
              <span>Preview Schedule AL inputs (auto-shown when Total Taxable Income &gt; ₹1 Crore)</span>
            </label>
          </div>
        )}
      </section>

      {/* Conditional Schedule AL */}
      {showScheduleAl && (
        <section
          className={`card verdict-card ${
            agentA.schedule_al.applicable && !agentA.schedule_al.confirmed_by_user
              ? 'verdict-stop'
              : 'verdict-neutral'
          }`}
        >
          <div className="gate0-header" style={{ marginBottom: 6 }}>
            <div>
              <h3>Schedule AL — Assets &amp; Liabilities at Cost (as of 31 Mar 2026)</h3>
              <p className="muted" style={{ margin: 0 }}>
                Mandatory when Total Taxable Income exceeds ₹1,00,00,000 (CBDT Notification No. 46/2026). Report acquisition cost, not market value.
              </p>
            </div>
            <span className={`badge ${agentA.schedule_al.applicable ? 'badge-red' : 'badge-neutral'}`}>
              {agentA.schedule_al.applicable ? 'Mandatory (> ₹1 Cr)' : 'Preview Only (≤ ₹1 Cr)'}
            </span>
          </div>

          <div className="manual-form-grid">
            <label className="field-stack">
              <span>Immovable Property at Cost (₹)</span>
              <input
                type="number"
                className="text-input"
                value={userInputs.schedule_al.immovable_property_cost_inr}
                onChange={(e) =>
                  updateAlField('immovable_property_cost_inr', parseNonNegNumber(e.target.value))
                }
              />
            </label>
            <label className="field-stack">
              <span>Bank Balances &amp; FD/RD (₹)</span>
              <input
                type="number"
                className="text-input"
                value={userInputs.schedule_al.bank_deposits_inr}
                onChange={(e) => updateAlField('bank_deposits_inr', parseNonNegNumber(e.target.value))}
              />
            </label>
            <label className="field-stack">
              <span>Shares, MFs &amp; US Equity at Cost (₹)</span>
              <input
                type="number"
                className="text-input"
                value={userInputs.schedule_al.shares_and_securities_cost_inr}
                onChange={(e) =>
                  updateAlField('shares_and_securities_cost_inr', parseNonNegNumber(e.target.value))
                }
              />
            </label>
            <label className="field-stack">
              <span>Insurance Policies &amp; Loans Given (₹)</span>
              <input
                type="number"
                className="text-input"
                value={userInputs.schedule_al.insurance_and_loans_inr}
                onChange={(e) => updateAlField('insurance_and_loans_inr', parseNonNegNumber(e.target.value))}
              />
            </label>
            <label className="field-stack">
              <span>Cash in Hand (₹)</span>
              <input
                type="number"
                className="text-input"
                value={userInputs.schedule_al.cash_in_hand_inr}
                onChange={(e) => updateAlField('cash_in_hand_inr', parseNonNegNumber(e.target.value))}
              />
            </label>
            <label className="field-stack">
              <span>Jewellery, Vehicles &amp; Other at Cost (₹)</span>
              <input
                type="number"
                className="text-input"
                value={userInputs.schedule_al.jewellery_vehicles_other_cost_inr}
                onChange={(e) =>
                  updateAlField('jewellery_vehicles_other_cost_inr', parseNonNegNumber(e.target.value))
                }
              />
            </label>
            <label className="field-stack">
              <span>Related Liabilities (₹)</span>
              <input
                type="number"
                className="text-input"
                value={userInputs.schedule_al.liabilities_inr}
                onChange={(e) => updateAlField('liabilities_inr', parseNonNegNumber(e.target.value))}
              />
            </label>
          </div>

          <div className="link-row" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <strong>Total Assets:</strong> {formatInr(agentA.schedule_al.total_assets_cost_inr)} ·{' '}
              <strong>Liabilities:</strong> {formatInr(agentA.schedule_al.liabilities_inr)} ·{' '}
              <strong>Net Assets:</strong> {formatInr(agentA.schedule_al.net_assets_inr)}
            </div>
            <label className="field-inline" style={{ cursor: 'pointer', fontSize: '0.88rem', fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={userInputs.schedule_al.confirmed_by_user}
                onChange={(e) => updateAlField('confirmed_by_user', e.target.checked)}
              />
              <span>Confirm Schedule AL items reviewed</span>
            </label>
          </div>

          {agentA.schedule_al.missing_prompts.length > 0 && (
            <ul className="checklist" style={{ marginTop: 10, fontSize: '0.86rem' }}>
              {agentA.schedule_al.missing_prompts.map((prompt) => (
                <li key={prompt}>{prompt}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Side-by-Side Old vs New Comparison */}
      <section className="card verdict-card verdict-pass">
        <div className="gate0-header" style={{ marginBottom: 8 }}>
          <div>
            <h3>Old vs New Tax Regime Comparison (AY 2026–27)</h3>
            <p style={{ margin: 0, fontWeight: 600 }}>{agentA.comparison.reason}</p>
          </div>
          <span className="badge badge-green">
            Recommended: {agentA.comparison.recommended_regime === 'NEW' ? 'New Regime (115BAC)' : 'Old Regime'}
            {agentA.comparison.tax_savings_inr > 0
              ? ` · Saves ${formatInr(agentA.comparison.tax_savings_inr)}`
              : ''}
          </span>
        </div>

        <div className="table-scroll">
          <table className="scope-table">
            <thead>
              <tr>
                <th>Computation Line</th>
                <th style={{ textAlign: 'right' }}>New Regime (Sec 115BAC)</th>
                <th style={{ textAlign: 'right' }}>Old Regime</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Gross Salary (Schedule S)</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.gross_salary_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.gross_salary_inr)}</td>
              </tr>
              <tr>
                <td>Less: Standard Deduction (capped once)</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.standard_deduction_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.standard_deduction_inr)}</td>
              </tr>
              <tr>
                <td>Less: Simple HRA u/s 10(13A), LTA &amp; Prof. Tax</td>
                <td style={{ textAlign: 'right' }}>{formatInr(0)}</td>
                <td style={{ textAlign: 'right' }}>
                  {formatInr(oldR.hra_exempt_inr + oldR.lta_exempt_inr + oldR.professional_tax_inr)}
                </td>
              </tr>
              <tr>
                <td>Schedule OS (Interest + Dividends)</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.schedule_os_total_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.schedule_os_total_inr)}</td>
              </tr>
              <tr>
                <td>Special-Rate Capital Gains (111A + 112 + 112A)</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.special_cg_total_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.special_cg_total_inr)}</td>
              </tr>
              <tr>
                <td>Gross Total Income</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.gross_total_income_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.gross_total_income_inr)}</td>
              </tr>
              <tr>
                <td>Less: Chapter VI-A Deductions (Sec 80A(2) capped)</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.chapter_via.total_allowed_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.chapter_via.total_allowed_inr)}</td>
              </tr>
              <tr>
                <td><strong>Total Taxable Income (Sec 288A rounded)</strong></td>
                <td style={{ textAlign: 'right' }}><strong>{formatInr(newR.total_taxable_income_inr)}</strong></td>
                <td style={{ textAlign: 'right' }}><strong>{formatInr(oldR.total_taxable_income_inr)}</strong></td>
              </tr>
              <tr>
                <td>Normal Slab Tax</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.normal_slab_tax_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.normal_slab_tax_inr)}</td>
              </tr>
              <tr>
                <td>Special-Rate CG Tax (111A @ 20%, 112/112A @ 12.5%)</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.special_cg_tax_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.special_cg_tax_inr)}</td>
              </tr>
              <tr>
                <td>Less: Sec 87A Rebate &amp; Marginal Relief</td>
                <td style={{ textAlign: 'right' }}>
                  {formatInr(newR.rebate_87a_inr + newR.rebate_87a_marginal_relief_inr)}
                </td>
                <td style={{ textAlign: 'right' }}>
                  {formatInr(oldR.rebate_87a_inr + oldR.rebate_87a_marginal_relief_inr)}
                </td>
              </tr>
              <tr>
                <td>
                  Surcharge (net of marginal relief)
                  <span className="muted"> · normal {Math.round(newR.surcharge_rate_normal * 100)}%/{Math.round(oldR.surcharge_rate_normal * 100)}%</span>
                </td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.surcharge_net_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.surcharge_net_inr)}</td>
              </tr>
              <tr>
                <td>Health &amp; Education Cess (4%)</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.cess_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.cess_inr)}</td>
              </tr>
              <tr>
                <td><strong>Total Tax Liability</strong></td>
                <td style={{ textAlign: 'right' }}><strong>{formatInr(newR.total_tax_liability_inr)}</strong></td>
                <td style={{ textAlign: 'right' }}><strong>{formatInr(oldR.total_tax_liability_inr)}</strong></td>
              </tr>
              <tr>
                <td>Less: Taxes Paid (TDS1 + TDS2 + TCS + Adv + SA)</td>
                <td style={{ textAlign: 'right' }}>{formatInr(newR.total_taxes_paid_inr)}</td>
                <td style={{ textAlign: 'right' }}>{formatInr(oldR.total_taxes_paid_inr)}</td>
              </tr>
              <tr>
                <td><strong>Net Payable / (Refund) — Sec 288B</strong></td>
                <td style={{ textAlign: 'right' }}>
                  <strong>
                    {newR.net_tax_payable_inr < 0
                      ? `Refund ${formatInr(Math.abs(newR.net_tax_payable_inr))}`
                      : formatInr(newR.net_tax_payable_inr)}
                  </strong>
                </td>
                <td style={{ textAlign: 'right' }}>
                  <strong>
                    {oldR.net_tax_payable_inr < 0
                      ? `Refund ${formatInr(Math.abs(oldR.net_tax_payable_inr))}`
                      : formatInr(oldR.net_tax_payable_inr)}
                  </strong>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {agentA.advisories.length > 0 && (
          <div style={{ marginTop: 12 }}>
            <strong>Agent A Advisories &amp; Risk Flags</strong>
            <ul className="checklist" style={{ fontSize: '0.88rem' }}>
              {agentA.advisories.map((adv) => (
                <li key={adv}>{adv}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Schedule Breakdown Grid */}
      <section className="card">
        <h3>Computed Schedule Summaries</h3>
        <div className="parsed-grid">
          <div className="checklist-card">
            <div className="checklist-card-head">
              <strong>Schedule S &amp; HRA</strong>
              <code>{agentA.schedule_s.doc_ids.join(', ') || '—'}</code>
            </div>
            <div className="kv-list">
              <div><span>Gross Salary:</span> <strong>{formatInr(agentA.schedule_s.gross_salary_inr)}</strong></div>
              <div><span>Sec 17(2) Perqs:</span> <strong>{formatInr(agentA.schedule_s.perquisites_17_2_inr)}</strong></div>
              <div>
                <span>HRA 10(13A){agentA.schedule_s.simple_hra.used_form16_fallback ? ' (Form 16)' : ' (Rule 2A)'}:</span>
                <strong>{formatInr(agentA.schedule_s.simple_hra.exempt_hra_inr)}</strong>
              </div>
              <div><span>NPS 80CCD(2) New / Old:</span> <strong>{formatInr(newR.chapter_via.sec_80ccd2_inr)} / {formatInr(oldR.chapter_via.sec_80ccd2_inr)}</strong></div>
              <div><span>80C / 80D / 80TTA (Old):</span> <span className="muted">{formatInr(oldR.chapter_via.sec_80c_inr)} / {formatInr(oldR.chapter_via.sec_80d_inr)} / {formatInr(oldR.chapter_via.sec_80tta_inr)}</span></div>
            </div>
          </div>

          <div className="checklist-card">
            <div className="checklist-card-head">
              <strong>Schedule OS (Quarterly Div.)</strong>
              <code>{agentA.schedule_os.doc_ids.join(', ') || '—'}</code>
            </div>
            <div className="kv-list">
              <div><span>Savings / FD Int.:</span> <strong>{formatInr(agentA.schedule_os.savings_interest_inr)} / {formatInr(agentA.schedule_os.fd_rd_interest_inr)}</strong></div>
              <div><span>Indian Dividends:</span> <strong>{formatInr(agentA.schedule_os.indian_dividend_inr)}</strong></div>
              <div><span>Q1 / Q2 / Q3:</span> <span className="muted">{formatInr(agentA.schedule_os.dividend_quarters.Q1_APR_JUN15)} / {formatInr(agentA.schedule_os.dividend_quarters.Q2_JUN16_SEP15)} / {formatInr(agentA.schedule_os.dividend_quarters.Q3_SEP16_DEC15)}</span></div>
              <div><span>Q4 / Q5:</span> <span className="muted">{formatInr(agentA.schedule_os.dividend_quarters.Q4_DEC16_MAR15)} / {formatInr(agentA.schedule_os.dividend_quarters.Q5_MAR16_MAR31)}</span></div>
            </div>
          </div>

          <div className="checklist-card">
            <div className="checklist-card-head">
              <strong>Schedule CG &amp; 112A</strong>
              <code>{cg.rule_refs.length} rules</code>
            </div>
            <div className="kv-list">
              <div><span>Net STCG 111A (20%):</span> <strong>{formatInr(cg.net_stcg_111a_inr)}</strong></div>
              <div><span>Net STCG Slab:</span> <strong>{formatInr(cg.net_stcg_slab_inr)}</strong></div>
              <div><span>Net LTCG 112A (before ₹1.25L):</span> <strong>{formatInr(cg.net_ltcg_112a_inr)}</strong></div>
              <div><span>112A Exemption Used:</span> <strong>{formatInr(cg.ltcg_112a_exemption_used_inr)}</strong></div>
              <div><span>Taxable LTCG 112A (12.5%):</span> <strong>{formatInr(cg.taxable_ltcg_112a_inr)}</strong></div>
              <div><span>BFLA Absorbed (ST / LT):</span> <span className="muted">{formatInr(cg.bfla_stcl_absorbed_inr)} / {formatInr(cg.bfla_ltcl_absorbed_inr)}</span></div>
            </div>
          </div>

          <div className="checklist-card">
            <div className="checklist-card-head">
              <strong>Taxes Paid &amp; 234B/C</strong>
              <code>{agentA.taxes_paid.doc_ids.join(', ') || '—'}</code>
            </div>
            <div className="kv-list">
              <div><span>TDS1 (Salary):</span> <strong>{formatInr(agentA.taxes_paid.tds1_salary_inr)}</strong></div>
              <div><span>TDS2 (Other) / TCS:</span> <strong>{formatInr(agentA.taxes_paid.tds2_other_inr)} / {formatInr(agentA.taxes_paid.tcs_inr)}</strong></div>
              <div><span>Adv. / Self-Ass. Tax:</span> <strong>{formatInr(agentA.taxes_paid.advance_tax_inr)} / {formatInr(agentA.taxes_paid.self_assessment_tax_inr)}</strong></div>
              <div>
                <span>Sec 234B / 234C Risk:</span>
                <strong>{agentA.taxes_paid.sec_234b_risk || agentA.taxes_paid.sec_234c_risk ? 'Check Portal' : 'None'}</strong>
              </div>
            </div>
          </div>
        </div>

        {cg.cfl_carry_forward_rows.length > 0 && (
          <div style={{ marginTop: 14 }}>
            <h4>Schedule CFL — Remaining Carry-Forward for AY 2027–28</h4>
            <div className="table-scroll">
              <table className="scope-table">
                <thead>
                  <tr>
                    <th>Loss AY</th>
                    <th style={{ textAlign: 'right' }}>STCL CF</th>
                    <th style={{ textAlign: 'right' }}>LTCL CF</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {cg.cfl_carry_forward_rows.map((row) => (
                    <tr key={row.loss_ay}>
                      <td>{row.loss_ay}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(row.stcl_cf_inr)}</td>
                      <td style={{ textAlign: 'right' }}>{formatInr(row.ltcl_cf_inr)}</td>
                      <td>
                        {row.expires_after_ay_2026_27 ? (
                          <span className="badge badge-yellow">
                            Expired after AY 2026–27 ({formatInr(row.expired_stcl_inr + row.expired_ltcl_inr)})
                          </span>
                        ) : (
                          <span className="badge badge-green">Carry forward to AY 2027–28</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Gate 2 Applicable Schedules Matrix */}
      <section className="card">
        <h3>Gate 2 — Applicable ITR-2 Schedules &amp; Readiness Matrix</h3>
        <div className="table-scroll">
          <table className="scope-table">
            <thead>
              <tr>
                <th>Schedule / Form</th>
                <th>Applicability</th>
                <th>Status</th>
                <th>Reason &amp; Rule Ref</th>
              </tr>
            </thead>
            <tbody>
              {gate2.schedules.map((sch) => {
                const stBadge = COMPLETENESS_BADGE_MAP[sch.completeness];
                return (
                  <tr key={sch.code}>
                    <td><strong>{sch.label}</strong></td>
                    <td>{sch.applicable ? 'Applicable' : 'Not Applicable'}</td>
                    <td>
                      <span className={`badge ${stBadge.className}`}>{stBadge.label}</span>
                    </td>
                    <td>
                      <div>{sch.reason}</div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>{sch.rule_ref}</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Frozen Scope Reference (Collapsible) */}
      <section className="card">
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
            Frozen AY 2026–27 Scope &amp; Reference SOT Status
          </summary>
          <table className="scope-table" style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th>Area</th>
                <th>In Scope (v1)</th>
                <th>Out of Scope (Hard Stop → CA)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Filer &amp; Filing</td>
                <td>Individual, age &lt; 60, ROR (never moved abroad), listed-company salary, timely 139(1) / revised 139(5) before 31 Dec 2026</td>
                <td>Age ≥ 60, NRI/RNOR, business/freelance/ITR-3/4, directors/partners, belated/ITR-U</td>
              </tr>
              <tr>
                <td>Regimes &amp; Deductions</td>
                <td>New (115BAC) &amp; Old comparison, simple HRA 10(13A), Corporate NPS 80CCD(2), standard Form 16 Chapter VI-A</td>
                <td>Schedule HP (rental/let-out &amp; home-loan 24(b)), 80DD/80DDB/80U/80EE/89(1)</td>
              </tr>
              <tr>
                <td>Indian Investments</td>
                <td>Delivery equities &amp; MFs strictly from broker Tax P&amp;L + MFCentral, Schedule CFL, AIS/TIS discrepancy audit</td>
                <td>Unlisted shares/ESOPs, SGBs, bonds/NCDs, REITs/InvITs, physical gold/real estate CG, intraday, F&amp;O, crypto, raw tradebooks</td>
              </tr>
              <tr>
                <td>US Foreign Equity</td>
                <td>US-listed stocks/ETFs/RSUs/ESPPs in USD only on E*TRADE, Charles Schwab, Vested; Schedule FA A2/A3 (CY 2025); Form 67 generation</td>
                <td>Foreign bank accounts (Table A1), 401(k)/IRA, non-US stocks/currencies, unsupported brokers</td>
              </tr>
              <tr>
                <td>High Income (&gt; ₹50L)</td>
                <td>Surcharge (&gt; ₹50L, 15% cap on 111A/112/112A &amp; dividends) + computed Schedule AL (&gt; ₹1 Cr as of 31 Mar 2026)</td>
                <td>Complex valuation disputes, direct Income Tax Portal submission</td>
              </tr>
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 12 }}>
            Reference SOT datasets in <code>reference/manifest.json</code> are currently marked{' '}
            <code>pending_verified_download</code> — official AY 2026–27 CBDT schema and verified SBI/market CSVs must
            be added with SHA-256 checksums before production filing use.
          </p>
        </details>
      </section>
    </div>
  );
}
