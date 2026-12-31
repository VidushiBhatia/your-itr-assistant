import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GATE_0_STORAGE_KEY,
  GATE_1_STORAGE_KEY,
  assertNoPiiLeak,
  classifyLocalFile,
  createDemoEligibleGate0Answers,
  createDemoGate1Selection,
  createEmptyGate0Answers,
  createEmptyGate1Selection,
  evaluateGate0,
  evaluateGate1,
  parseCachedGate0Profile,
  parseCachedGate1Selection,
  redactFreeText,
  redactPayload,
  sha256Bytes,
  sha256Hex,
  type DocId,
  type DocumentCategory,
  type FilingWindow,
  type Gate0AnswerValue,
  type Gate0Answers,
  type Gate0CachedProfile,
  type Gate0QuestionId,
  type Gate1AnswerValue,
  type Gate1CachedSelection,
  type Gate1StreamSelection,
  type Gate1ToggleId,
  type IndexedDocument,
  type SupportedUsBroker,
  type TaskMode,
} from '@itr-copilot/core';
import playbookRaw from '../../../public/playbook.md?raw';
import aisSampleRaw from '../../../tests/fixtures/synthetic_filer_01/ais_sample.json?raw';
import ttbrSampleRaw from '../../../tests/fixtures/synthetic_filer_01/sbi_ttbr_usd_synthetic.csv?raw';
import stockSampleRaw from '../../../tests/fixtures/synthetic_filer_01/us_stock_prices_synthetic.csv?raw';
import Gate0EntryGate, { type RestoredProfileMeta } from './components/Gate0EntryGate';
import Gate1DocumentIntake from './components/Gate1DocumentIntake';
import FaqView from './components/FaqView';

type TabKey = 'gate0' | 'gate1' | 'scope' | 'audit' | 'helper' | 'faq';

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

function loadInitialGate0(): {
  profile: Gate0CachedProfile | null;
  storageAvailable: boolean;
} {
  try {
    const raw = window.localStorage.getItem(GATE_0_STORAGE_KEY);
    if (!raw) return { profile: null, storageAvailable: true };
    return { profile: parseCachedGate0Profile(raw), storageAvailable: true };
  } catch {
    return { profile: null, storageAvailable: false };
  }
}

function loadInitialGate1(): Gate1CachedSelection | null {
  try {
    const raw = window.localStorage.getItem(GATE_1_STORAGE_KEY);
    if (!raw) return null;
    return parseCachedGate1Selection(raw);
  } catch {
    return null;
  }
}

function isTextFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return lower.endsWith('.json') || lower.endsWith('.csv') || lower.endsWith('.txt');
}

export default function App() {
  const initialG0Ref = useRef<{ profile: Gate0CachedProfile | null; storageAvailable: boolean } | null>(null);
  if (initialG0Ref.current === null) {
    initialG0Ref.current = loadInitialGate0();
  }
  const initialProfile = initialG0Ref.current.profile;

  const initialG1Ref = useRef<Gate1CachedSelection | null | undefined>(undefined);
  if (initialG1Ref.current === undefined) {
    initialG1Ref.current = loadInitialGate1();
  }
  const initialG1 = initialG1Ref.current;

  const [activeTab, setActiveTab] = useState<TabKey>('gate0');
  const [taskMode, setTaskMode] = useState<TaskMode>(initialProfile?.task_mode ?? 'CREATE_PREVIEW');
  const [filingWindow, setFilingWindow] = useState<FilingWindow>(
    initialProfile?.filing_window ?? 'TIMELY_139_1'
  );
  const [gate0Answers, setGate0Answers] = useState<Gate0Answers>(
    () => initialProfile?.answers ?? createEmptyGate0Answers()
  );
  const [profileLabel, setProfileLabel] = useState<string>(initialProfile?.profile_label ?? '');
  const [restoredProfileMeta, setRestoredProfileMeta] = useState<RestoredProfileMeta | null>(
    initialProfile
      ? { profile_label: initialProfile.profile_label, saved_at: initialProfile.saved_at }
      : null
  );
  const [storageAvailable] = useState<boolean>(initialG0Ref.current.storageAvailable);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(initialProfile?.saved_at ?? null);
  const [hasUserInteractedG0, setHasUserInteractedG0] = useState<boolean>(false);

  // Gate 1 state: toggles persist locally, documents stay strictly in volatile memory!
  const [gate1Selection, setGate1Selection] = useState<Gate1StreamSelection>(
    () => initialG1?.selection ?? createEmptyGate1Selection()
  );
  const [hasUserInteractedG1, setHasUserInteractedG1] = useState<boolean>(false);
  const [documents, setDocuments] = useState<IndexedDocument[]>([]);
  const fileTextMapRef = useRef<Map<DocId, string>>(new Map());
  const nextDocSeqRef = useRef<number>(1);

  const [rawInput, setRawInput] = useState<string>(SYNTHETIC_SAMPLE);
  const [copiedLabel, setCopiedLabel] = useState<string | null>(null);

  const gate0Evaluation = useMemo(
    () => evaluateGate0({ answers: gate0Answers, taskMode, filingWindow }),
    [gate0Answers, taskMode, filingWindow]
  );

  const gate1Evaluation = useMemo(
    () =>
      evaluateGate1({
        gate0SignOff: gate0Evaluation.signOff,
        taskMode,
        selection: gate1Selection,
        documents,
      }),
    [gate0Evaluation.signOff, taskMode, gate1Selection, documents]
  );

  useEffect(() => {
    if (!hasUserInteractedG0 || !storageAvailable) return;
    const savedAt = new Date().toISOString();
    const payload: Gate0CachedProfile = {
      version: 1,
      assessment_year: 'AY_2026_27',
      profile_label: profileLabel,
      saved_at: savedAt,
      task_mode: taskMode,
      filing_window: filingWindow,
      answers: gate0Answers,
    };
    try {
      window.localStorage.setItem(GATE_0_STORAGE_KEY, JSON.stringify(payload));
      setLastSavedAt(savedAt);
    } catch {
      // Ignore quota / privacy mode errors
    }
  }, [hasUserInteractedG0, storageAvailable, profileLabel, taskMode, filingWindow, gate0Answers]);

  useEffect(() => {
    if (!hasUserInteractedG1 || !storageAvailable) return;
    const payload: Gate1CachedSelection = {
      version: 1,
      assessment_year: 'AY_2026_27',
      saved_at: new Date().toISOString(),
      selection: gate1Selection,
    };
    try {
      window.localStorage.setItem(GATE_1_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }, [hasUserInteractedG1, storageAvailable, gate1Selection]);

  const handleTaskModeChange = (mode: TaskMode) => {
    setHasUserInteractedG0(true);
    setTaskMode(mode);
  };

  const handleFilingWindowChange = (win: FilingWindow) => {
    setHasUserInteractedG0(true);
    setFilingWindow(win);
  };

  const handleProfileLabelChange = (label: string) => {
    setHasUserInteractedG0(true);
    setProfileLabel(label);
  };

  const handleAnswerChange = (questionId: Gate0QuestionId, value: Gate0AnswerValue) => {
    setHasUserInteractedG0(true);
    setGate0Answers((prev) => ({ ...prev, [questionId]: value }));
  };

  const handleLoadDemoG0 = () => {
    setHasUserInteractedG0(true);
    setRestoredProfileMeta(null);
    setProfileLabel('Demo Eligible Profile');
    setFilingWindow('TIMELY_139_1');
    setGate0Answers(createDemoEligibleGate0Answers());
  };

  const handleResetAllG0 = () => {
    setHasUserInteractedG0(false);
    setRestoredProfileMeta(null);
    setProfileLabel('');
    setFilingWindow('TIMELY_139_1');
    setGate0Answers(createEmptyGate0Answers());
    setLastSavedAt(null);
    try {
      window.localStorage.removeItem(GATE_0_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleGate1ToggleChange = (id: Gate1ToggleId, value: Gate1AnswerValue) => {
    setHasUserInteractedG1(true);
    setGate1Selection((prev) => {
      const nextUsBrokers = id === 'has_us_equity' && value === 'no' ? [] : prev.us_brokers;
      return {
        toggles: { ...prev.toggles, [id]: value },
        us_brokers: nextUsBrokers,
      };
    });
  };

  const handleUsBrokerToggle = (broker: SupportedUsBroker) => {
    setHasUserInteractedG1(true);
    setGate1Selection((prev) => {
      const exists = prev.us_brokers.includes(broker);
      return {
        ...prev,
        us_brokers: exists
          ? prev.us_brokers.filter((b) => b !== broker)
          : [...prev.us_brokers, broker],
      };
    });
  };

  const handleFilesAdded = async (fileList: FileList) => {
    const incoming = Array.from(fileList);
    const addedDocs: IndexedDocument[] = [];

    for (const file of incoming) {
      const seq = nextDocSeqRef.current;
      nextDocSeqRef.current += 1;

      const buffer = await file.arrayBuffer();
      const sha256 = sha256Bytes(new Uint8Array(buffer));
      const textContent = isTextFile(file.name) ? await file.text() : undefined;

      const indexed = classifyLocalFile({
        fileName: file.name,
        fileSizeBytes: file.size,
        sha256,
        textContent,
        sequenceNumber: seq,
      });

      if (textContent !== undefined) {
        fileTextMapRef.current.set(indexed.doc_id, textContent);
      }
      addedDocs.push(indexed);
    }

    setDocuments((prev) => [...prev, ...addedDocs]);
  };

  const handleDocumentCategoryChange = (docId: DocId, category: DocumentCategory) => {
    setDocuments((prev) =>
      prev.map((doc) =>
        doc.doc_id === docId
          ? {
              ...doc,
              category,
              warnings:
                category === 'RAW_TRADEBOOK_REJECTED'
                  ? [
                      'Raw tradebooks and contract notes are rejected in v1. Please upload your broker-generated Tax P&L report instead.',
                    ]
                  : doc.warnings.filter((w) => !w.startsWith('Could not auto-detect')),
            }
          : doc
      )
    );
  };

  const handleDocumentRemove = (docId: DocId) => {
    fileTextMapRef.current.delete(docId);
    setDocuments((prev) => prev.filter((doc) => doc.doc_id !== docId));
  };

  const handleLoadDemoPack = () => {
    setHasUserInteractedG1(true);
    setGate1Selection(createDemoGate1Selection());
    fileTextMapRef.current.clear();

    const demoEntries: Array<{ fileName: string; content: string; isText: boolean }> = [
      { fileName: 'ais_sample_ay2026_27.json', content: aisSampleRaw, isText: true },
      { fileName: 'form16_sample_employer_fy2526.pdf', content: 'synthetic-form16-pdf', isText: false },
      { fileName: 'bank_interest_sample_fy2526.csv', content: 'date,amount_inr\n2026-03-31,18450', isText: true },
      { fileName: 'zerodha_tax_pnl_sample_fy2526.xlsx', content: 'synthetic-taxpnl-xlsx', isText: false },
      { fileName: 'mfcentral_cas_sample_fy2526.pdf', content: 'synthetic-mfcentral-pdf', isText: false },
      { fileName: 'schwab_rsu_sample_cy2025.csv', content: 'date,action,ticker\n2025-06-15,VEST,ACME', isText: true },
      { fileName: 'sbi_ttbr_usd_synthetic.csv', content: ttbrSampleRaw, isText: true },
      { fileName: 'us_stock_prices_synthetic.csv', content: stockSampleRaw, isText: true },
    ];

    const built: IndexedDocument[] = [];
    let seq = 1;
    for (const entry of demoEntries) {
      const doc = classifyLocalFile({
        fileName: entry.fileName,
        fileSizeBytes: entry.content.length,
        sha256: sha256Hex(entry.content),
        textContent: entry.isText ? entry.content : undefined,
        sequenceNumber: seq,
      });
      seq += 1;
      if (entry.isText) {
        fileTextMapRef.current.set(doc.doc_id, entry.content);
      }
      built.push(doc);
    }
    nextDocSeqRef.current = seq;
    setDocuments(built);
  };

  const handleResetGate1 = () => {
    setHasUserInteractedG1(false);
    setGate1Selection(createEmptyGate1Selection());
    fileTextMapRef.current.clear();
    nextDocSeqRef.current = 1;
    setDocuments([]);
    try {
      window.localStorage.removeItem(GATE_1_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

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

  const buildMissingDocsPrompt = () => {
    const missingLines = gate1Evaluation.missingRequired.map(
      (item) => `- ${item.label} (have ${item.actualCount}/${item.minCount})`
    );
    return [
      'I am preparing my Indian ITR-2 for AY 2026-27 (FY 2025-26) using ITR Copilot.',
      'Please give me clear, step-by-step instructions on where to download these missing documents safely (do NOT ask me to paste any personal data or upload files here):',
      '',
      ...missingLines,
    ].join('\n');
  };

  const buildRedactedPrompt = () => {
    const gateContext = gate0Evaluation.signOff
      ? `Gate 0 Status: ELIGIBLE (SHA-256: ${gate0Evaluation.signOff.answers_sha256})`
      : `Gate 0 Status: ${gate0Evaluation.status} (${gate0Evaluation.answeredCount}/${gate0Evaluation.totalCount} answered)`;

    return [
      'You are acting as Agent B (independent sanity-check reviewer) for Indian ITR-2, AY 2026-27 (FY 2025-26).',
      `Task: ${taskMode === 'CREATE_PREVIEW' ? 'Task 1 (Create ITR-2 Preview Document)' : 'Task 2 (Review / Audit an ITR Preview)'}`,
      gateContext,
      `Gate 1 Status: ${gate1Evaluation.status} (${documents.length} indexed doc(s))`,
      'All PII below has been redacted locally inside my browser. Do NOT ask me to paste raw PAN, Aadhaar, Form 16, or bank statements.',
      'Please review for obvious anomalies, regime comparison notes (Old vs New, simple HRA only, no Schedule HP), Schedule CFL, Form 67 checks, and plain-English follow-up questions.',
      '',
      '--- PII-REDACTED DATA ---',
      redactionOutput.redactedText,
    ].join('\n');
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <h1>ITR Copilot — AY 2026–27</h1>
          <p>100% browser-only, local-first Indian ITR-2 preview &amp; audit assistant (Phase 2)</p>
        </div>
        <div className="badges">
          <span className="badge badge-green">Zero Upload · Local Browser Only</span>
          <span className="badge badge-neutral">CSP: connect-src &apos;none&apos; (prod build)</span>
          {gate0Evaluation.status === 'ELIGIBLE' && (
            <span className="badge badge-green">Gate 0: Eligible</span>
          )}
          {gate0Evaluation.status === 'HARD_STOP' && (
            <span className="badge badge-red">Gate 0: Hard Stop</span>
          )}
          {gate0Evaluation.status === 'INCOMPLETE' && (
            <span className="badge badge-yellow">
              Gate 0: {gate0Evaluation.answeredCount}/{gate0Evaluation.totalCount}
            </span>
          )}
          {gate1Evaluation.status === 'READY' && (
            <span className="badge badge-green">Gate 1: Ready ({documents.length})</span>
          )}
          {gate1Evaluation.status === 'HARD_STOP' && (
            <span className="badge badge-red">Gate 1: Hard Stop</span>
          )}
        </div>
      </header>

      <section className="task-bar no-print" aria-label="Task selection">
        <strong>Workflow Task:</strong>
        <button
          type="button"
          className={`btn ${taskMode === 'CREATE_PREVIEW' ? 'btn-primary' : ''}`}
          onClick={() => handleTaskModeChange('CREATE_PREVIEW')}
        >
          Task 1: Create ITR-2 Preview Document
        </button>
        <button
          type="button"
          className={`btn ${taskMode === 'REVIEW_PREVIEW' ? 'btn-primary' : ''}`}
          onClick={() => handleTaskModeChange('REVIEW_PREVIEW')}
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
          className={`tab-btn ${activeTab === 'gate0' ? 'active' : ''}`}
          onClick={() => setActiveTab('gate0')}
        >
          1. Entry Gate (Gate 0)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'gate1' ? 'active' : ''}`}
          onClick={() => setActiveTab('gate1')}
        >
          2. Documents (Gate 1)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'scope' ? 'active' : ''}`}
          onClick={() => setActiveTab('scope')}
        >
          3. Scope &amp; Rules (Gate 2)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
          onClick={() => setActiveTab('audit')}
        >
          4. Audit &amp; Dossier (Gate 3)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'helper' ? 'active' : ''}`}
          onClick={() => setActiveTab('helper')}
        >
          5. Free AI Helper
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'faq' ? 'active' : ''}`}
          onClick={() => setActiveTab('faq')}
        >
          6. FAQs
        </button>
      </nav>

      {activeTab === 'gate0' && (
        <Gate0EntryGate
          taskMode={taskMode}
          filingWindow={filingWindow}
          answers={gate0Answers}
          profileLabel={profileLabel}
          restoredProfileMeta={restoredProfileMeta}
          storageAvailable={storageAvailable}
          lastSavedAt={lastSavedAt}
          evaluation={gate0Evaluation}
          onProfileLabelChange={handleProfileLabelChange}
          onFilingWindowChange={handleFilingWindowChange}
          onAnswerChange={handleAnswerChange}
          onLoadDemo={handleLoadDemoG0}
          onResetAll={handleResetAllG0}
          onDismissRestoredWarning={() => setRestoredProfileMeta(null)}
          onContinueToGate1={() => setActiveTab('gate1')}
          onContinueToHelper={() => setActiveTab('helper')}
          onOpenFaqs={() => setActiveTab('faq')}
        />
      )}

      {activeTab === 'gate1' && (
        <Gate1DocumentIntake
          gate0Evaluation={gate0Evaluation}
          taskMode={taskMode}
          selection={gate1Selection}
          documents={documents}
          evaluation={gate1Evaluation}
          onToggleChange={handleGate1ToggleChange}
          onUsBrokerToggle={handleUsBrokerToggle}
          onFilesAdded={(files) => {
            void handleFilesAdded(files);
          }}
          onDocumentCategoryChange={handleDocumentCategoryChange}
          onDocumentRemove={handleDocumentRemove}
          onLoadDemoPack={handleLoadDemoPack}
          onResetGate1={handleResetGate1}
          onGoToGate0={() => setActiveTab('gate0')}
          onGoToHelperWithMissingDocs={() => setActiveTab('helper')}
        />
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
            Local parsers and cross-source discrepancy checks ship in <strong>Phase 3</strong>; deterministic math,
            ready-to-file <strong>Form 67</strong>, and printable A4 reports ship in <strong>Phases 4–7</strong>.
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
              {gate1Evaluation.missingRequired.length > 0 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() => copyText(buildMissingDocsPrompt(), 'Copied missing-doc help prompt!')}
                >
                  Copy Missing-Doc Help Prompt ({gate1Evaluation.missingRequired.length})
                </button>
              )}
              <a className="btn" href="./playbook.md" target="_blank" rel="noopener noreferrer">
                playbook.md
              </a>
              <a className="btn" href="./llms.txt" target="_blank" rel="noopener noreferrer">
                llms.txt
              </a>
              <a className="btn" href="./guides/faq.md" target="_blank" rel="noopener noreferrer">
                FAQs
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

      {activeTab === 'faq' && <FaqView />}
    </div>
  );
}
