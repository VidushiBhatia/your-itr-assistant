import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GATE_0_STORAGE_KEY,
  GATE_1_STORAGE_KEY,
  assertNoPiiLeak,
  classifyLocalFile,
  consolidateForm16s,
  createDefaultTaxEngineUserInputs,
  createDemoEligibleGate0Answers,
  createDemoGate1Selection,
  createEmptyGate0Answers,
  createEmptyGate1Selection,
  evaluateGate0,
  evaluateGate1,
  evaluateGate2,
  mergeBankSummaries,
  mergeBrokerTaxPnls,
  mergeMfCentralSummaries,
  parseAisJson,
  parseBankInterestCsvOrJson,
  parseBrokerTaxPnlCsv,
  parseCachedGate0Profile,
  parseCachedGate1Selection,
  parseForm16,
  parseMfCentralCsvOrJson,
  parsePriorItrCflJson,
  redactFreeText,
  redactPayload,
  runAgentA,
  runCrossSourceReconciliation,
  sha256Bytes,
  sha256Hex,
  type BrokerTaxPnlColumnMapping,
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
  type ParsedAisSummary,
  type ParsedBankSummary,
  type ParsedBrokerTaxPnl,
  type ParsedForm16Employer,
  type ParsedMfCentralSummary,
  type ParsedPriorItrCfl,
  type SupportedUsBroker,
  type TaskMode,
  type TaxEngineUserInputs,
} from '@itr-copilot/core';
import playbookRaw from '../../../public/playbook.md?raw';
import aisSampleRaw from '../../../tests/fixtures/synthetic_filer_01/ais_sample.json?raw';
import form16SampleRaw from '../../../tests/fixtures/synthetic_filer_01/form16_employer_a.json?raw';
import bankSampleRaw from '../../../tests/fixtures/synthetic_filer_01/bank_interest_sample.csv?raw';
import brokerPnlSampleRaw from '../../../tests/fixtures/synthetic_filer_01/zerodha_tax_pnl_sample.csv?raw';
import mfCentralSampleRaw from '../../../tests/fixtures/synthetic_filer_01/mfcentral_sample.csv?raw';
import priorItrSampleRaw from '../../../tests/fixtures/synthetic_filer_01/prior_itr_ay2025_26.json?raw';
import ttbrSampleRaw from '../../../tests/fixtures/synthetic_filer_01/sbi_ttbr_usd_synthetic.csv?raw';
import stockSampleRaw from '../../../tests/fixtures/synthetic_filer_01/us_stock_prices_synthetic.csv?raw';
import Gate0EntryGate, { type RestoredProfileMeta } from './components/Gate0EntryGate';
import Gate1DocumentIntake from './components/Gate1DocumentIntake';
import Phase3ParsersDiscrepancies, {
  type ManualForm16Input,
} from './components/Phase3ParsersDiscrepancies';
import Phase4TaxEngine from './components/Phase4TaxEngine';
import FaqView from './components/FaqView';

type TabKey = 'gate0' | 'gate1' | 'reconcile' | 'scope' | 'audit' | 'helper' | 'faq';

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
  const [fileTextVersion, setFileTextVersion] = useState<number>(0);

  // Phase 3 interactive overrides (volatile memory only)
  const [brokerCustomMapping, setBrokerCustomMapping] = useState<BrokerTaxPnlColumnMapping>({});
  const [manualForm16, setManualForm16] = useState<ManualForm16Input>({
    gross_salary_inr: 0,
    perquisites_17_2_inr: 0,
    hra_exempt_10_13a_inr: 0,
    standard_deduction_inr: 75000,
    professional_tax_inr: 0,
    nps_80ccd2_inr: 0,
    deduction_80c_inr: 0,
    deduction_80d_inr: 0,
    tds_deducted_inr: 0,
  });
  const [taxUserInputs, setTaxUserInputs] = useState<TaxEngineUserInputs>(
    createDefaultTaxEngineUserInputs
  );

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

  // Phase 3: run local deterministic parsers & cross-source discrepancy reconciliation
  const phase3Parsed = useMemo(() => {
    void fileTextVersion;
    const textMap = fileTextMapRef.current;
    const parseErrors: string[] = [];

    let ais: ParsedAisSummary | null = null;
    const form16Employers: ParsedForm16Employer[] = [];
    const bankParts: ParsedBankSummary[] = [];
    const brokerParts: ParsedBrokerTaxPnl[] = [];
    const mfParts: ParsedMfCentralSummary[] = [];
    let priorCfl: ParsedPriorItrCfl | null = null;
    let hasBinaryForm16 = false;

    for (const doc of documents) {
      const text = textMap.get(doc.doc_id);
      try {
        if (doc.category === 'AIS_JSON' && text) {
          ais = parseAisJson(text, doc.doc_id, doc.file_name);
        } else if (doc.category === 'FORM_16') {
          if (text) {
            form16Employers.push(parseForm16(text, doc.doc_id, doc.file_name));
          } else {
            hasBinaryForm16 = true;
            if (manualForm16.gross_salary_inr > 0 || manualForm16.tds_deducted_inr > 0) {
              form16Employers.push({
                doc_id: doc.doc_id,
                source_file: doc.file_name,
                employer_label: `Manual Entry (${doc.doc_id})`,
                gross_salary_inr: manualForm16.gross_salary_inr,
                perquisites_17_2_inr: manualForm16.perquisites_17_2_inr,
                hra_exempt_10_13a_inr: manualForm16.hra_exempt_10_13a_inr,
                standard_deduction_inr: manualForm16.standard_deduction_inr,
                professional_tax_inr: manualForm16.professional_tax_inr,
                nps_80ccd2_inr: manualForm16.nps_80ccd2_inr,
                deduction_80c_inr: manualForm16.deduction_80c_inr,
                deduction_80d_inr: manualForm16.deduction_80d_inr,
                tds_deducted_inr: manualForm16.tds_deducted_inr,
                confidence: 'manual',
              });
            }
          }
        } else if (doc.category === 'BANK_INTEREST_DIVIDEND' && text) {
          bankParts.push(parseBankInterestCsvOrJson(text, doc.doc_id, doc.file_name));
        } else if (doc.category === 'BROKER_TAX_PNL' && text) {
          brokerParts.push(parseBrokerTaxPnlCsv(text, doc.doc_id, doc.file_name, brokerCustomMapping));
        } else if (doc.category === 'MFCENTRAL_STATEMENT' && text) {
          mfParts.push(parseMfCentralCsvOrJson(text, doc.doc_id, doc.file_name));
        } else if (doc.category === 'PRIOR_YEAR_ITR_JSON' && text) {
          priorCfl = parsePriorItrCflJson(text, doc.doc_id, doc.file_name);
        }
      } catch (err) {
        parseErrors.push(
          `${doc.doc_id} (${doc.file_name}): ${err instanceof Error ? err.message : 'Failed to parse file.'}`
        );
      }
    }

    const form16 = form16Employers.length > 0 ? consolidateForm16s(form16Employers) : null;
    const bank = bankParts.length > 0 ? mergeBankSummaries(bankParts) : null;
    const brokerTaxPnl = brokerParts.length > 0 ? mergeBrokerTaxPnls(brokerParts) : null;
    const mfCentral = mfParts.length > 0 ? mergeMfCentralSummaries(mfParts) : null;

    const report = runCrossSourceReconciliation({
      ais,
      form16,
      bank,
      brokerTaxPnl,
      mfCentral,
      priorCfl,
      negativeDeclarations: gate1Evaluation.negativeDeclarations,
    });

    return {
      ais,
      form16,
      bank,
      brokerTaxPnl,
      mfCentral,
      priorCfl,
      parseErrors,
      hasBinaryForm16,
      report,
    };
  }, [
    documents,
    fileTextVersion,
    brokerCustomMapping,
    manualForm16,
    gate1Evaluation.negativeDeclarations,
  ]);

  const agentAResult = useMemo(
    () =>
      runAgentA({
        filingWindow,
        ais: phase3Parsed.ais,
        form16: phase3Parsed.form16,
        bank: phase3Parsed.bank,
        brokerTaxPnl: phase3Parsed.brokerTaxPnl,
        mfCentral: phase3Parsed.mfCentral,
        priorCfl: phase3Parsed.priorCfl,
        userInputs: taxUserInputs,
      }),
    [filingWindow, phase3Parsed, taxUserInputs]
  );

  const gate2Evaluation = useMemo(
    () =>
      evaluateGate2({
        gate0SignOff: gate0Evaluation.signOff,
        gate1SignOff: gate1Evaluation.signOff,
        gate1Selection,
        discrepancyReport: phase3Parsed.report,
        agentAResult,
        filingWindow,
      }),
    [
      gate0Evaluation.signOff,
      gate1Evaluation.signOff,
      gate1Selection,
      phase3Parsed.report,
      agentAResult,
      filingWindow,
    ]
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

    setFileTextVersion((v) => v + 1);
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
    setFileTextVersion((v) => v + 1);
    setDocuments((prev) => prev.filter((doc) => doc.doc_id !== docId));
  };

  const handleLoadDemoPack = () => {
    setHasUserInteractedG0(true);
    setRestoredProfileMeta(null);
    setGate0Answers(createDemoEligibleGate0Answers());
    setProfileLabel('Demo Eligible Profile');
    setFilingWindow('TIMELY_139_1');

    setHasUserInteractedG1(true);
    const demoSel = createDemoGate1Selection();
    demoSel.toggles.has_prior_year_capital_losses = 'yes';
    setGate1Selection(demoSel);
    setBrokerCustomMapping({});
    fileTextMapRef.current.clear();

    const demoEntries: Array<{ fileName: string; content: string; isText: boolean }> = [
      { fileName: 'ais_sample.json', content: aisSampleRaw, isText: true },
      { fileName: 'form16_employer_a.json', content: form16SampleRaw, isText: true },
      { fileName: 'bank_interest_sample.csv', content: bankSampleRaw, isText: true },
      { fileName: 'zerodha_tax_pnl_sample.csv', content: brokerPnlSampleRaw, isText: true },
      { fileName: 'mfcentral_sample.csv', content: mfCentralSampleRaw, isText: true },
      { fileName: 'prior_itr_ay2025_26.json', content: priorItrSampleRaw, isText: true },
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
    setFileTextVersion((v) => v + 1);
    setDocuments(built);
  };

  const handleResetGate1 = () => {
    setHasUserInteractedG1(false);
    setGate1Selection(createEmptyGate1Selection());
    setBrokerCustomMapping({});
    fileTextMapRef.current.clear();
    nextDocSeqRef.current = 1;
    setFileTextVersion((v) => v + 1);
    setDocuments([]);
    try {
      window.localStorage.removeItem(GATE_1_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const handleExplainDiscrepanciesWithAi = () => {
    const flagged = phase3Parsed.report.items.filter((i) => i.severity !== 'GREEN');
    setRawInput(
      JSON.stringify(
        {
          assessment_year: 'AY_2026_27',
          cross_source_counts: phase3Parsed.report.counts,
          flagged_discrepancies: flagged.map((i) => ({
            id: i.id,
            severity: i.severity,
            title: i.title,
            source_a_inr: i.source_a_value_inr,
            source_b_inr: i.source_b_value_inr,
            delta_inr: i.delta_inr,
            ais_feedback_candidate: i.ais_feedback_candidate,
            explanation: i.explanation,
          })),
        },
        null,
        2
      )
    );
    setActiveTab('helper');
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
      `Gate 2 Status: ${gate2Evaluation.status} (${gate2Evaluation.rule_package_version}, Recommended: ${agentAResult.comparison.recommended_regime})`,
      `Cross-Source Discrepancies: Green=${phase3Parsed.report.counts.green}, Yellow=${phase3Parsed.report.counts.yellow}, Red=${phase3Parsed.report.counts.red}, HardStop=${phase3Parsed.report.counts.hard_stop}`,
      'All PII below has been redacted locally inside my browser. Do NOT ask me to paste raw PAN, Aadhaar, Form 16, or bank statements.',
      'Please explain any discrepancies or risks in plain English, including whether AIS Feedback may be appropriate.',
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
          <p>100% browser-only, local-first Indian ITR-2 preview &amp; audit assistant (Phase 4)</p>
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
          {gate1Evaluation.status === 'READY' && (
            <span className="badge badge-green">Gate 1: Ready ({documents.length})</span>
          )}
          {phase3Parsed.report.has_blocking_issues && (
            <span className="badge badge-red">
              Reconcile: {phase3Parsed.report.counts.red + phase3Parsed.report.counts.hard_stop} Blocker(s)
            </span>
          )}
          {gate2Evaluation.status === 'FROZEN' && (
            <span className="badge badge-green">Gate 2: Frozen</span>
          )}
          {gate2Evaluation.status === 'FROZEN_WITH_WARNINGS' && (
            <span className="badge badge-yellow">Gate 2: Warnings</span>
          )}
          {gate2Evaluation.status === 'HARD_STOP' && (
            <span className="badge badge-red">Gate 2: Hard Stop</span>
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
          className={`tab-btn ${activeTab === 'reconcile' ? 'active' : ''}`}
          onClick={() => setActiveTab('reconcile')}
        >
          3. Parse &amp; Reconcile
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'scope' ? 'active' : ''}`}
          onClick={() => setActiveTab('scope')}
        >
          4. Rules &amp; Tax Engine (Gate 2)
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
          onClick={() => setActiveTab('audit')}
        >
          5. Audit &amp; Dossier
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'helper' ? 'active' : ''}`}
          onClick={() => setActiveTab('helper')}
        >
          6. Free AI Helper
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'faq' ? 'active' : ''}`}
          onClick={() => setActiveTab('faq')}
        >
          7. FAQs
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
          onContinueToPhase3={() => setActiveTab('reconcile')}
          onGoToHelperWithMissingDocs={() => setActiveTab('helper')}
        />
      )}

      {activeTab === 'reconcile' && (
        <Phase3ParsersDiscrepancies
          ais={phase3Parsed.ais}
          form16={phase3Parsed.form16}
          bank={phase3Parsed.bank}
          brokerTaxPnl={phase3Parsed.brokerTaxPnl}
          mfCentral={phase3Parsed.mfCentral}
          priorCfl={phase3Parsed.priorCfl}
          parseErrors={phase3Parsed.parseErrors}
          hasBinaryForm16={phase3Parsed.hasBinaryForm16}
          manualForm16={manualForm16}
          onManualForm16Change={setManualForm16}
          brokerCustomMapping={brokerCustomMapping}
          onBrokerMappingChange={setBrokerCustomMapping}
          report={phase3Parsed.report}
          onLoadDemoPack={handleLoadDemoPack}
          onExplainWithFreeAi={handleExplainDiscrepanciesWithAi}
          onGoToGate1={() => setActiveTab('gate1')}
          onContinueToPhase4={() => setActiveTab('scope')}
        />
      )}

      {activeTab === 'scope' && (
        <Phase4TaxEngine
          gate2={gate2Evaluation}
          agentA={agentAResult}
          userInputs={taxUserInputs}
          onUserInputsChange={setTaxUserInputs}
          hasAnySourceData={Boolean(
            phase3Parsed.ais ||
              phase3Parsed.form16 ||
              phase3Parsed.bank ||
              phase3Parsed.brokerTaxPnl ||
              phase3Parsed.mfCentral ||
              phase3Parsed.priorCfl
          )}
          onLoadDemoPack={handleLoadDemoPack}
          onGoToGate0={() => setActiveTab('gate0')}
          onGoToGate1={() => setActiveTab('gate1')}
          onGoToReconcile={() => setActiveTab('reconcile')}
          onGoToAudit={() => setActiveTab('audit')}
        />
      )}

      {activeTab === 'audit' && (
        <section className="card">
          <h2>A4 Filing Dossier &amp; Red / Yellow / Green Auditor (Preview)</h2>
          <p className="muted">
            Deterministic AY 2026–27 tax math ships in <strong>Phase 4</strong>; US brokers &amp; ready-to-file{' '}
            <strong>Form 67</strong> in <strong>Phase 5</strong>; printable A4 reports in <strong>Phases 6–7</strong>.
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
