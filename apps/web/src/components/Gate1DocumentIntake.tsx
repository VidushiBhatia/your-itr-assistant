import { useRef, useState } from 'react';
import {
  DOCUMENT_CATEGORY_LABELS,
  DocumentCategorySchema,
  GATE_1_TOGGLES,
  type DocId,
  type DocumentCategory,
  type Gate0Evaluation,
  type Gate1AnswerValue,
  type Gate1Evaluation,
  type Gate1StreamSelection,
  type Gate1ToggleId,
  type IndexedDocument,
  type SupportedUsBroker,
  type TaskMode,
} from '@itr-copilot/core';

interface Gate1DocumentIntakeProps {
  gate0Evaluation: Gate0Evaluation;
  taskMode: TaskMode;
  selection: Gate1StreamSelection;
  documents: IndexedDocument[];
  evaluation: Gate1Evaluation;
  onToggleChange: (id: Gate1ToggleId, value: Gate1AnswerValue) => void;
  onUsBrokerToggle: (broker: SupportedUsBroker) => void;
  onFilesAdded: (files: FileList) => void;
  onDocumentCategoryChange: (docId: DocId, category: DocumentCategory) => void;
  onDocumentRemove: (docId: DocId) => void;
  onLoadDemoPack: () => void;
  onResetGate1: () => void;
  onGoToGate0: () => void;
  onContinueToPhase3: () => void;
  onGoToHelperWithMissingDocs: () => void;
}

const US_BROKER_OPTIONS: Array<{ id: SupportedUsBroker; label: string }> = [
  { id: 'ETRADE', label: 'E*TRADE' },
  { id: 'CHARLES_SCHWAB', label: 'Charles Schwab' },
  { id: 'VESTED', label: 'Vested' },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function Gate1DocumentIntake({
  gate0Evaluation,
  taskMode,
  selection,
  documents,
  evaluation,
  onToggleChange,
  onUsBrokerToggle,
  onFilesAdded,
  onDocumentCategoryChange,
  onDocumentRemove,
  onLoadDemoPack,
  onResetGate1,
  onGoToGate0,
  onContinueToPhase3,
  onGoToHelperWithMissingDocs,
}: Gate1DocumentIntakeProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (gate0Evaluation.status !== 'ELIGIBLE') {
    return (
      <section className="card verdict-card verdict-neutral">
        <h2>Gate 1 Locked — Complete Gate 0 First</h2>
        <p className="muted">
          Gate 1 (Document Checklist &amp; Local Dropzone) unlocks only after all 10 eligibility checks in{' '}
          <strong>Gate 0</strong> pass.
        </p>
        <p>
          Current Gate 0 status:{' '}
          {gate0Evaluation.status === 'HARD_STOP' ? (
            <span className="badge badge-red">Hard Stop ({gate0Evaluation.hardStops.length})</span>
          ) : (
            <span className="badge badge-yellow">
              Incomplete ({gate0Evaluation.answeredCount}/{gate0Evaluation.totalCount})
            </span>
          )}
        </p>
        <button type="button" className="btn btn-primary no-print" onClick={onGoToGate0}>
          ← Go to Gate 0 Entry Gate
        </button>
      </section>
    );
  }

  const requiredItems = evaluation.checklist.filter((i) => i.required);
  const recommendedItems = evaluation.checklist.filter((i) => !i.required);

  return (
    <div className="gate1-container">
      <section className="card">
        <div className="gate0-header">
          <div>
            <h2>Gate 1 — Guided Document Checklist &amp; Local Dropzone</h2>
            <p className="muted" style={{ margin: 0 }}>
              Tell us which income streams apply for <strong>AY 2026–27</strong>. Inactive streams automatically
              generate signed <strong>Negative Declarations</strong>. Files stay strictly in volatile browser memory —
              never uploaded and never saved to <code>localStorage</code>.
            </p>
          </div>
          <div>
            {evaluation.status === 'READY' && <span className="badge badge-green">Ready · Sign-off Generated</span>}
            {evaluation.status === 'HARD_STOP' && (
              <span className="badge badge-red">Hard Stop · {evaluation.hardStops.length} Blocker(s)</span>
            )}
            {evaluation.status === 'MISSING_DOCUMENTS' && (
              <span className="badge badge-yellow">
                Missing {evaluation.missingRequired.length} Required Doc(s)
              </span>
            )}
            {evaluation.status === 'INCOMPLETE_TOGGLES' && (
              <span className="badge badge-neutral">
                Toggles {evaluation.answeredTogglesCount}/{evaluation.totalTogglesCount}
              </span>
            )}
          </div>
        </div>

        <div className="link-row no-print">
          <button type="button" className="btn btn-primary" onClick={onLoadDemoPack}>
            Load Synthetic Demo Pack
          </button>
          <button type="button" className="btn" onClick={onResetGate1}>
            Reset Gate 1
          </button>
          <a className="btn" href="./guides/where-to-download.md" target="_blank" rel="noopener noreferrer">
            Full Download Guide
          </a>
        </div>
      </section>

      {/* Step 2A: Income & Scenario Toggles */}
      <section className="card">
        <h3>Step 2A — Income &amp; Scenario Toggles ({evaluation.answeredTogglesCount}/{evaluation.totalTogglesCount})</h3>
        <div className="question-list">
          {GATE_1_TOGGLES.map((t) => {
            const selected = selection.toggles[t.id];
            return (
              <div key={t.id} className="toggle-row">
                <div className="question-body">
                  <div className="question-meta">
                    <span className="q-num">T{t.order}</span>
                    <strong>{t.title}</strong>
                    {selected === 'no' && <span className="badge badge-neutral">Negative Declaration</span>}
                  </div>
                  <p className="question-text">{t.question}</p>
                  {t.helperText && <p className="muted question-helper">{t.helperText}</p>}

                  {t.id === 'has_us_equity' && selected === 'yes' && (
                    <div className="broker-picker">
                      <span className="muted" style={{ fontWeight: 600 }}>
                        Select your supported US platform(s) (USD only):
                      </span>
                      <div className="link-row" style={{ marginTop: 6 }}>
                        {US_BROKER_OPTIONS.map((broker) => {
                          const checked = selection.us_brokers.includes(broker.id);
                          return (
                            <label key={broker.id} className={`broker-chip ${checked ? 'broker-chip-active' : ''}`}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => onUsBrokerToggle(broker.id)}
                              />
                              {broker.label}
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                <div className="yes-no-group no-print" role="group" aria-label={t.title}>
                  <button
                    type="button"
                    className={`btn choice-btn ${selected === 'yes' ? 'choice-ok' : ''}`}
                    aria-pressed={selected === 'yes'}
                    onClick={() => onToggleChange(t.id, 'yes')}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    className={`btn choice-btn ${selected === 'no' ? 'choice-neutral' : ''}`}
                    aria-pressed={selected === 'no'}
                    onClick={() => onToggleChange(t.id, 'no')}
                  >
                    No
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {evaluation.negativeDeclarations.length > 0 && (
          <details className="neg-decl-box">
            <summary>
              Auto-Generated Negative Declarations ({evaluation.negativeDeclarations.length})
            </summary>
            <ul className="checklist">
              {evaluation.negativeDeclarations.map((nd) => (
                <li key={nd.toggleId}>
                  <strong>{nd.title}:</strong> {nd.statement}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {/* Step 2B: Personalized Checklist */}
      <section className="card">
        <div className="gate0-header">
          <div>
            <h3 style={{ margin: 0 }}>Step 2B — Your Personalized Document Checklist</h3>
            <p className="muted" style={{ margin: '4px 0 0' }}>
              Active for{' '}
              <strong>
                {taskMode === 'CREATE_PREVIEW'
                  ? 'Task 1 (Create ITR-2 Preview)'
                  : 'Task 2 (Review / Audit ITR Preview)'}
              </strong>
              . Expand any item for exact download instructions.
            </p>
          </div>
          {evaluation.missingRequired.length > 0 && (
            <button type="button" className="btn no-print" onClick={onGoToHelperWithMissingDocs}>
              Ask Free AI for Download Help
            </button>
          )}
        </div>

        <h4 className="checklist-subheading">Required Documents ({requiredItems.length})</h4>
        <div className="checklist-grid">
          {requiredItems.map((item) => (
            <div
              key={item.category}
              className={`checklist-card ${
                item.status === 'PRESENT'
                  ? 'checklist-ok'
                  : item.status === 'INVALID'
                    ? 'checklist-bad'
                    : ''
              }`}
            >
              <div className="checklist-card-head">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                  <strong>{item.label}</strong>
                  {item.isSot && <span className="badge badge-neutral">SOT CSV</span>}
                </div>
                {item.status === 'PRESENT' && (
                  <span className="badge badge-green">
                    Present ({item.actualCount}/{item.minCount})
                  </span>
                )}
                {item.status === 'MISSING' && (
                  <span className="badge badge-yellow">
                    Missing ({item.actualCount}/{item.minCount})
                  </span>
                )}
                {item.status === 'INVALID' && (
                  <span className="badge badge-red">Invalid ({item.invalidCount})</span>
                )}
              </div>
              <details className="download-guide">
                <summary>Where to download</summary>
                <p>{item.downloadGuide}</p>
              </details>
            </div>
          ))}
        </div>

        {recommendedItems.length > 0 && (
          <>
            <h4 className="checklist-subheading" style={{ marginTop: 16 }}>
              Recommended / Optional ({recommendedItems.length})
            </h4>
            <div className="checklist-grid">
              {recommendedItems.map((item) => (
                <div
                  key={item.category}
                  className={`checklist-card ${item.status === 'PRESENT' ? 'checklist-ok' : ''}`}
                >
                  <div className="checklist-card-head">
                    <strong>{item.label}</strong>
                    {item.status === 'PRESENT' ? (
                      <span className="badge badge-green">Added ({item.actualCount})</span>
                    ) : (
                      <span className="badge badge-neutral">Optional</span>
                    )}
                  </div>
                  <details className="download-guide">
                    <summary>Where to download</summary>
                    <p>{item.downloadGuide}</p>
                  </details>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Step 2C: Local Dropzone & Master Document Index */}
      <section className="card">
        <h3>Step 2C — Private Local Dropzone &amp; Master Document Index ({documents.length})</h3>
        <div
          className={`dropzone no-print ${isDragging ? 'dropzone-active' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
              onFilesAdded(e.dataTransfer.files);
            }
          }}
        >
          <p style={{ margin: '0 0 8px', fontWeight: 600 }}>
            Drag &amp; drop tax files here (AIS/TIS JSON, Form 16, Broker Tax P&amp;L, MFCentral, US Brokers, SOT CSVs)
          </p>
          <p className="muted" style={{ margin: '0 0 12px', fontSize: '0.84rem' }}>
            100% local in browser memory — never uploaded, never saved in <code>localStorage</code>. Clears on page refresh.
          </p>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".json,.csv,.pdf,.xlsx,.xls,.txt"
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onFilesAdded(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            Select Local Files
          </button>
        </div>

        {documents.length > 0 && (
          <div className="table-scroll" style={{ marginTop: 14 }}>
            <table className="scope-table">
              <thead>
                <tr>
                  <th>Doc ID</th>
                  <th>File</th>
                  <th>Category (override if needed)</th>
                  <th>Validation / Notes</th>
                  <th>SHA-256</th>
                  <th className="no-print">Action</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc.doc_id}>
                    <td>
                      <code>{doc.doc_id}</code>
                    </td>
                    <td>
                      <div>{doc.file_name}</div>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>
                        {formatBytes(doc.file_size_bytes)}
                      </div>
                    </td>
                    <td>
                      <select
                        className="text-input"
                        aria-label={`Category for ${doc.doc_id}`}
                        value={doc.category}
                        onChange={(e) =>
                          onDocumentCategoryChange(doc.doc_id, e.target.value as DocumentCategory)
                        }
                      >
                        {DocumentCategorySchema.options.map((cat) => (
                          <option key={cat} value={cat}>
                            {DOCUMENT_CATEGORY_LABELS[cat]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      {doc.sot_validation && doc.sot_validation.valid && (
                        <div className="badge badge-green">
                          SOT OK · {doc.sot_validation.row_count} rows ({doc.sot_validation.date_range})
                          {doc.sot_validation.tickers ? ` · ${doc.sot_validation.tickers.join(', ')}` : ''}
                        </div>
                      )}
                      {doc.sot_validation && !doc.sot_validation.valid && (
                        <div className="badge badge-red">SOT Error: {doc.sot_validation.error}</div>
                      )}
                      {doc.warnings.length > 0 && (
                        <ul className="doc-warnings">
                          {doc.warnings.map((w) => (
                            <li key={w}>{w}</li>
                          ))}
                        </ul>
                      )}
                      {!doc.sot_validation && doc.warnings.length === 0 && (
                        <span className="badge badge-green">Indexed</span>
                      )}
                    </td>
                    <td>
                      <code style={{ fontSize: '0.78rem' }}>{doc.sha256.slice(0, 12)}…</code>
                    </td>
                    <td className="no-print">
                      <button
                        type="button"
                        className="btn btn-danger-outline"
                        style={{ padding: '4px 9px', fontSize: '0.78rem' }}
                        onClick={() => onDocumentRemove(doc.doc_id)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Gate 1 Verdict Card */}
      {evaluation.status === 'HARD_STOP' && (
        <section className="card verdict-card verdict-stop" role="alert">
          <h2>Gate 1 Result: Hard Stop — Fix Blocker(s) Below</h2>
          <ul className="checklist">
            {evaluation.hardStops.map((hs, idx) => (
              <li key={`${hs.code}-${hs.docId ?? idx}`}>{hs.message}</li>
            ))}
          </ul>
        </section>
      )}

      {evaluation.status === 'READY' && evaluation.signOff && (
        <section className="card verdict-card verdict-pass" role="status">
          <h2>Gate 1 Result: Document Index Complete &amp; Ready</h2>
          <p>
            All required source documents (including active SOT CSVs) are indexed with zero blockers. Local document
            parsing and cross-source discrepancy checks arrive in <strong>Phase 3</strong>.
          </p>
          <div className="signoff-box">
            <div>
              <span className="muted">Indexed Documents:</span> <strong>{evaluation.signOff.document_count}</strong>
            </div>
            <div>
              <span className="muted">Negative Declarations:</span>{' '}
              <strong>{evaluation.signOff.negative_declarations_count}</strong>
            </div>
            <div>
              <span className="muted">Document Index SHA-256:</span>{' '}
              <code className="hash-text">{evaluation.signOff.document_index_sha256}</code>
            </div>
          </div>
          <div className="link-row no-print" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary" onClick={onContinueToPhase3}>
              Continue to Parse &amp; Reconcile →
            </button>
          </div>
          {evaluation.unclassifiedCount > 0 && (
            <p className="muted" style={{ marginTop: 8, marginBottom: 0 }}>
              Note: {evaluation.unclassifiedCount} extra file(s) are still marked <code>Unclassified</code> — assign a
              category above if you want them parsed in Phase 3.
            </p>
          )}
        </section>
      )}

      {evaluation.status === 'MISSING_DOCUMENTS' && (
        <section className="card verdict-card verdict-neutral">
          <h2>Gate 1 Result: {evaluation.missingRequired.length} Required Document(s) Missing</h2>
          <ul className="checklist">
            {evaluation.missingRequired.map((item) => (
              <li key={item.category}>
                <strong>{item.label}</strong> ({item.actualCount}/{item.minCount})
              </li>
            ))}
          </ul>
        </section>
      )}

      {evaluation.status === 'INCOMPLETE_TOGGLES' && (
        <section className="card verdict-card verdict-neutral">
          <h2>
            Gate 1 Result: Answer {evaluation.totalTogglesCount - evaluation.answeredTogglesCount} Remaining Toggle(s)
          </h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            Answer all 9 income &amp; scenario toggles in Step 2A to finalize your Negative Declarations and checklist.
          </p>
        </section>
      )}
    </div>
  );
}
