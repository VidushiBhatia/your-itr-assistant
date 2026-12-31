import { useMemo, useState } from 'react';
import {
  assertNoPiiLeak,
  redactFreeText,
  redactPayload,
  type TaskMode,
} from '@itr-copilot/core';
import playbookRaw from '../../../public/playbook.md?raw';

type TabKey = 'intake' | 'scope' | 'audit' | 'helper';

const SYNTHETIC_SAMPLE = JSON.stringify(
  {
    assessment_year: 'AY_2026_27',
    doc_id: 'DOC-001',
    name: 'Aarav Sample',
    pan: 'ABCDE1234F',
    aadhaar: '1234 5678 9012',
    dob: '1994-05-10',
    email: 'aarav.sample@example.com',
    phone: '+91 9876543210',
    address: '42 Fictional Residency, Bengaluru 560001',
    employerName: 'Sample Listed Corp India Pvt Ltd',
    tan: 'ABCD12345E',
    brokerAccountId: 'SCHW-000111222',
    currency: 'INR',
    gross_salary_inr: 2850000,
    hra_exempt_inr: 240000,
    nps_80ccd2_inr: 180000,
    indian_ltcg_112a_inr: 195000,
    us_dividend_usd: 420.5,
    us_tax_withheld_usd: 105.13,
  },
  null,
  2
);

const GATE_0_ITEMS = [
  'Individual filer (not HUF, trust, estate, or deceased person)',
  'Under age 60 throughout FY 2025–26 (no senior / super-senior slabs)',
  'Resident & Ordinarily Resident (ROR) — lived in India, never moved abroad',
  'AY 2026–27 timely original u/s 139(1) or revised u/s 139(5) on or before 31 Dec 2026',
  'Salaried employee of listed companies / MNC Indian subsidiaries (no business/freelance)',
  'Not a director of any company and not a partner in any firm / LLP',
  'Zero House Property claims (no Schedule HP rental income or home-loan 24(b) interest)',
  'Zero standalone foreign bank accounts (Table A1), zero 401(k)/IRA, zero non-US currencies',
  'US-listed stocks/ETFs/RSUs/ESPPs strictly on E*TRADE, Charles Schwab, or Vested (USD only)',
  'Zero unlisted ESOPs, SGBs, bonds/NCDs, REITs/InvITs, physical gold/real estate CG, intraday, F&O, or crypto',
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('helper');
  const [taskMode, setTaskMode] = useState<TaskMode>('CREATE_PREVIEW');
  const [rawInput, setRawInput] = useState<string>(SYNTHETIC_SAMPLE);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const redactionOutput = useMemo(() => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return {
        redactedText: '',
        replacementCount: 0,
        extractedSecrets: [] as string[],
        leakCheck: { safe: true, findings: [] },
        mode: 'empty' as const,
      };
    }

    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const result = redactPayload(parsed);
      const leakCheck = assertNoPiiLeak(result.redactedJson, result.extractedSecrets);
      return {
        redactedText: result.redactedJson,
        replacementCount: result.replacementCount,
        extractedSecrets: result.extractedSecrets,
        leakCheck,
        mode: 'json' as const,
      };
    } catch {
      const result = redactFreeText(trimmed);
      const leakCheck = assertNoPiiLeak(result.redacted, result.extractedSecrets);
      return {
        redactedText: result.redacted,
        replacementCount: result.replacementCount,
        extractedSecrets: result.extractedSecrets,
        leakCheck,
        mode: 'text' as const,
      };
    }
  }, [rawInput]);

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLabel(label);
      window.setTimeout(() => setCopiedLabel(null), 2200);
    } catch {
      setCopiedLabel('Clipboard blocked — copy manually from the box.');
      window.setTimeout(() => setCopiedLabel(null), 3000);
    }
  };

  const buildRedactedPrompt = () =>
    [
      'You are acting as Agent B (independent sanity-check reviewer) for Indian ITR-2, AY 2026-27 (FY 2025-26).',
      'All PII below has been redacted locally inside my browser. Do NOT ask me to paste raw PAN, Aadhaar, Form 16, or bank statements.',
      'Please review for obvious anomalies, regime comparison notes (Old vs New, simple HRA only, no Schedule HP), Schedule CFL, Form 67 checks, and plain-English follow-up questions.',
      '',
      '--- PII-REDACTED DATA ---',
      redactionOutput.redactedText,
    ].join('\n');

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <h1>ITR Copilot — AY 2026–27</h1>
          <p>100% browser-only, local-first Indian ITR-2 preview &amp; audit assistant (Phase 0 shell)</p>
        </div>
        <div className="badges">
          <span className="badge badge-green">Zero Upload · Local Browser Only</span>
          <span className="badge badge-neutral">CSP: connect-src &apos;none&apos; (prod build)</span>
          <span className="badge badge-yellow">No Paid LLM Required</span>
        </div>
      </header>

      <section className="task-bar no-print" aria-label="Task selection">
        <strong>Workflow Task:</strong>
        <button
          type="button"
          className={`btn ${taskMode === 'CREATE_PREVIEW' ? 'btn-primary' : ''}`}
          onClick={() => setTaskMode('CREATE_PREVIEW')}
        >
          Task 1: Create ITR-2 Preview Document
        </button>
        <button
          type="button"
          className={`btn ${taskMode === 'REVIEW_PREVIEW' ? 'btn-primary' : ''}`}
          onClick={() => setTaskMode('REVIEW_PREVIEW')}
        >
          Task 2: Review / Audit an ITR Preview
        </button>
        <span className="muted">
          {taskMode === 'CREATE_PREVIEW'
            ? 'Generates a copy-ready dossier with optional validation via Task 2.'
            : 'Exact accepted Task 2 input formats are TBD (see docs/SCOPE.md).'}
        </span>
      </section>

      <nav className="tabs no-print" aria-label="Primary sections">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'intake' ? 'active' : ''}`}
          onClick={() => setActiveTab('intake')}
        >
          1. Eligibility &amp; Intake (Phase 1–2)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'scope' ? 'active' : ''}`}
          onClick={() => setActiveTab('scope')}
        >
          2. Scope &amp; Rules (Phase 4)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
          onClick={() => setActiveTab('audit')}
        >
          3. Audit &amp; Dossier (Phase 6–7)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'helper' ? 'active' : ''}`}
          onClick={() => setActiveTab('helper')}
        >
          4. Free AI Helper (Live in Phase 0)
        </button>
      </nav>

      {activeTab === 'intake' && (
        <section className="card">
          <h2>Gate 0 Entry Gate &amp; Gate 1 Document Checklist (Preview)</h2>
          <p className="muted">
            Interactive Gate 0 flows arrive in <strong>Phase 1</strong>; local drag-and-drop intake arrives in{' '}
            <strong>Phase 2</strong>.
          </p>
          <h3>Gate 0 — 10 Plain-English Eligibility Checks</h3>
          <ol className="checklist">
            {GATE_0_ITEMS.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
          <h3>Gate 1 — Core Documents &amp; Source-of-Truth (SOT) CSVs</h3>
          <ul className="checklist">
            <li>AIS &amp; TIS JSON exports (Income Tax Portal)</li>
            <li>Form 16 (Part A &amp; B — single or multiple employers)</li>
            <li>Bank savings / FD interest &amp; dividend statements</li>
            <li>Strictly broker-generated Indian Tax P&amp;L reports + MFCentral CAS (no raw tradebooks)</li>
            <li>Prior-year timely-filed ITR JSON (if claiming Schedule CFL)</li>
            <li>US Brokerage statements: E*TRADE, Charles Schwab, or Vested (USD only)</li>
            <li>
              <strong>SOT CSV:</strong> <code>USD SBI TTBR CSV</code> (Dec 2024 – Mar 2026) for Rule 115 FX conversions
            </li>
            <li>
              <strong>SOT CSV:</strong> <code>US Stock/ETF Historical Prices CSV</code> (CY 2025 / FY 2025–26) for
              Schedule FA peak &amp; closing values
            </li>
          </ul>
        </section>
      )}

      {activeTab === 'scope' && (
        <section className="card">
          <h2>Frozen AY 2026–27 Scope &amp; Reference SOT Status</h2>
          <table className="scope-table">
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
                <td>Full Surcharge (marginal relief &amp; caps) + computed Schedule AL (as of 31 Mar 2026)</td>
                <td>Complex valuation disputes, direct Income Tax Portal submission</td>
              </tr>
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 12 }}>
            Reference SOT datasets in <code>reference/manifest.json</code> are currently marked{' '}
            <code>pending_verified_download</code> — official AY 2026–27 CBDT schema and verified SBI/market CSVs must
            be added with SHA-256 checksums before production filing use.
          </p>
        </section>
      )}

      {activeTab === 'audit' && (
        <section className="card">
          <h2>A4 Filing Dossier &amp; Red / Yellow / Green Auditor (Preview)</h2>
          <p className="muted">
            Deterministic calculation, cross-source discrepancy reconciliation, ready-to-file <strong>Form 67</strong>,
            and printable A4 reports ship in <strong>Phases 3–7</strong>. Zero native PDF libraries needed — output uses
            your browser&apos;s native <strong>Print → Save as PDF</strong>.
          </p>
          <button type="button" className="btn no-print" onClick={() => window.print()}>
            Test A4 Print Layout
          </button>
        </section>
      )}

      {activeTab === 'helper' && (
        <>
          <section className="card">
            <h2>Option A — Start with the Free LLM Playbook (No Subscription Needed)</h2>
            <p className="muted">
              Give the single-file Playbook URL (or click <strong>Copy Playbook</strong> for LLMs that cannot fetch
              URLs) to free <strong>ChatGPT</strong>, <strong>Gemini</strong>, or <strong>Claude</strong>. It walks
              through Gate 0 eligibility and document checklists — and stops you before you ever paste raw PII.
            </p>
            <div className="link-row no-print">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => copyText(playbookRaw, 'Copied Playbook!')}
              >
                Copy Playbook
              </button>
              <a className="btn" href="./playbook.md" target="_blank" rel="noopener noreferrer">
                playbook.md
              </a>
              <a className="btn" href="./llms.txt" target="_blank" rel="noopener noreferrer">
                llms.txt
              </a>
              <a className="btn" href="./guides/where-to-download.md" target="_blank" rel="noopener noreferrer">
                Where to Download Guide
              </a>
              <a className="btn" href="./rules/ay-2026-27.md" target="_blank" rel="noopener noreferrer">
                AY 2026–27 Rules
              </a>
              {copiedLabel && <span className="status-note">{copiedLabel}</span>}
            </div>
          </section>

          <section className="card">
            <h2>Option B — Live Local PII Redactor &amp; Leak-Check Preview</h2>
            <p className="muted">
              Runs 100% locally in browser memory via <code>@itr-copilot/core</code>. Never paste raw Form 16 PDFs or
              real PAN/Aadhaar into a cloud LLM — redact first and verify zero leaks below.
            </p>
            <div className="link-row no-print" style={{ marginBottom: 10 }}>
              <button type="button" className="btn" onClick={() => setRawInput(SYNTHETIC_SAMPLE)}>
                Load Synthetic Sample Data
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!redactionOutput.leakCheck.safe || !redactionOutput.redactedText}
                onClick={() => copyText(buildRedactedPrompt(), 'Copied PII-redacted prompt!')}
              >
                Copy PII-Redacted Prompt
              </button>
              {redactionOutput.leakCheck.safe ? (
                <span className="badge badge-green">
                  0 PII Leaks Detected · {redactionOutput.replacementCount} redaction(s)
                </span>
              ) : (
                <span className="badge badge-red">
                  Blocked · {redactionOutput.leakCheck.findings.length} potential leak(s)
                </span>
              )}
            </div>

            <div className="grid-2">
              <div>
                <strong>Raw Input (stays strictly in browser memory)</strong>
                <textarea
                  className="code-box"
                  aria-label="Raw local input"
                  value={rawInput}
                  onChange={(e) => setRawInput(e.target.value)}
                />
              </div>
              <div>
                <strong>Redacted Output Preview ({redactionOutput.mode.toUpperCase()} mode)</strong>
                <pre className="code-box" aria-label="Redacted output preview">
                  {redactionOutput.redactedText || 'Enter JSON or text on the left to preview redaction.'}
                </pre>
              </div>
            </div>

            <div className="link-row no-print" style={{ marginTop: 14 }}>
              <span className="muted" style={{ alignSelf: 'center' }}>
                Open free web chat (paste redacted prompt only):
              </span>
              <a className="btn" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">
                ChatGPT Free
              </a>
              <a className="btn" href="https://gemini.google.com/" target="_blank" rel="noopener noreferrer">
                Gemini Free
              </a>
              <a className="btn" href="https://claude.ai/" target="_blank" rel="noopener noreferrer">
                Claude Free
              </a>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
