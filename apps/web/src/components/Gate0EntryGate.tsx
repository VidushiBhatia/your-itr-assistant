import {
  GATE_0_QUESTIONS,
  type FilingWindow,
  type Gate0AnswerValue,
  type Gate0Answers,
  type Gate0Evaluation,
  type Gate0QuestionId,
  type TaskMode,
} from '@itr-copilot/core';

export interface RestoredProfileMeta {
  profile_label: string;
  saved_at: string;
}

interface Gate0EntryGateProps {
  taskMode: TaskMode;
  filingWindow: FilingWindow;
  answers: Gate0Answers;
  profileLabel: string;
  restoredProfileMeta: RestoredProfileMeta | null;
  storageAvailable: boolean;
  lastSavedAt: string | null;
  evaluation: Gate0Evaluation;
  onProfileLabelChange: (label: string) => void;
  onFilingWindowChange: (window: FilingWindow) => void;
  onAnswerChange: (questionId: Gate0QuestionId, value: Gate0AnswerValue) => void;
  onLoadDemo: () => void;
  onResetAll: () => void;
  onDismissRestoredWarning: () => void;
  onContinueToGate1: () => void;
  onContinueToHelper: () => void;
  onOpenFaqs: () => void;
}

function formatSavedTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export default function Gate0EntryGate({
  taskMode,
  filingWindow,
  answers,
  profileLabel,
  restoredProfileMeta,
  storageAvailable,
  lastSavedAt,
  evaluation,
  onProfileLabelChange,
  onFilingWindowChange,
  onAnswerChange,
  onLoadDemo,
  onResetAll,
  onDismissRestoredWarning,
  onContinueToGate1,
  onContinueToHelper,
  onOpenFaqs,
}: Gate0EntryGateProps) {
  const progressPct = Math.round((evaluation.answeredCount / evaluation.totalCount) * 100);

  return (
    <div className="gate0-container">
      {restoredProfileMeta && (
        <div className="alert-banner alert-warning no-print" role="alert">
          <div>
            <strong>Saved profile loaded from local browser cache.</strong>{' '}
            You are viewing an older saved profile
            {restoredProfileMeta.profile_label ? (
              <>
                {' '}
                (<code>{restoredProfileMeta.profile_label}</code>)
              </>
            ) : null}{' '}
            last saved on <strong>{formatSavedTime(restoredProfileMeta.saved_at)}</strong>. Please review every answer
            to confirm nothing changed for FY 2025–26.
          </div>
          <div className="link-row" style={{ marginTop: 8 }}>
            <button type="button" className="btn" onClick={onDismissRestoredWarning}>
              I&apos;ve Reviewed It
            </button>
            <button type="button" className="btn btn-danger-outline" onClick={onResetAll}>
              Clear Saved Profile &amp; Start Fresh
            </button>
          </div>
        </div>
      )}

      <section className="card">
        <div className="gate0-header">
          <div>
            <h2>Gate 0 — Entry Gate (&ldquo;Is this tool right for you?&rdquo;)</h2>
            <p className="muted" style={{ margin: 0 }}>
              Answer 10 plain-English Yes/No questions. No tax jargon, no uploads, and instant feedback on whether your
              AY 2026–27 filing fits safely inside v1 scope.
            </p>
          </div>
          <div>
            {evaluation.status === 'ELIGIBLE' && (
              <span className="badge badge-green">Eligible · 10 / 10 Passed</span>
            )}
            {evaluation.status === 'HARD_STOP' && (
              <span className="badge badge-red">
                Hard Stop · {evaluation.hardStops.length} Issue(s)
              </span>
            )}
            {evaluation.status === 'INCOMPLETE' && (
              <span className="badge badge-neutral">
                Incomplete · {evaluation.answeredCount} / {evaluation.totalCount} Answered
              </span>
            )}
          </div>
        </div>

        <div className="progress-track" aria-label={`Progress: ${progressPct}%`}>
          <div
            className={`progress-fill ${
              evaluation.status === 'HARD_STOP'
                ? 'progress-red'
                : evaluation.status === 'ELIGIBLE'
                  ? 'progress-green'
                  : ''
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="gate0-controls no-print">
          <label className="field-inline">
            <span className="muted">Profile label (optional, no PAN/name):</span>
            <input
              type="text"
              className="text-input"
              maxLength={80}
              placeholder="e.g. FY 2025-26 Check"
              value={profileLabel}
              onChange={(e) => onProfileLabelChange(e.target.value)}
            />
          </label>

          <div className="field-inline">
            <span className="muted">Filing type:</span>
            <button
              type="button"
              className={`btn ${filingWindow === 'TIMELY_139_1' ? 'btn-primary' : ''}`}
              onClick={() => onFilingWindowChange('TIMELY_139_1')}
            >
              Timely Original u/s 139(1)
            </button>
            <button
              type="button"
              className={`btn ${filingWindow === 'REVISED_139_5_BEFORE_DEC_31_2026' ? 'btn-primary' : ''}`}
              onClick={() => onFilingWindowChange('REVISED_139_5_BEFORE_DEC_31_2026')}
            >
              Revised u/s 139(5) (before 31 Dec 2026)
            </button>
          </div>

          <div className="link-row" style={{ marginTop: 0 }}>
            <button type="button" className="btn" onClick={onLoadDemo}>
              Load Demo Eligible Answers
            </button>
            <button type="button" className="btn" onClick={onResetAll}>
              Clear / Start Fresh
            </button>
          </div>
        </div>

        <p className="muted" style={{ marginBottom: 0, fontSize: '0.82rem' }}>
          {storageAvailable ? (
            lastSavedAt ? (
              <>
                Auto-saved locally in this browser (never uploaded) · Last saved{' '}
                <strong>{formatSavedTime(lastSavedAt)}</strong>
              </>
            ) : (
              'Answers auto-save locally in this browser so you do not have to re-enter them.'
            )
          ) : (
            'Browser local storage is unavailable; answers remain in memory for this tab only.'
          )}
        </p>

        {evaluation.regimeNotice && (
          <div className="alert-banner alert-warning" style={{ marginTop: 12, marginBottom: 0 }}>
            <strong>Heads up:</strong> {evaluation.regimeNotice}
          </div>
        )}
      </section>

      <div className="question-list">
        {GATE_0_QUESTIONS.map((q) => {
          const selected = answers[q.id];
          const isDisqualified = selected !== null && selected !== q.eligibleAnswer;
          const isPassed = selected !== null && selected === q.eligibleAnswer;

          return (
            <section
              key={q.id}
              className={`card question-card ${
                isDisqualified ? 'question-stop' : isPassed ? 'question-pass' : ''
              }`}
            >
              <div className="question-row">
                <div className="question-body">
                  <div className="question-meta">
                    <span className="q-num">Q{q.order}</span>
                    <strong>{q.title}</strong>
                    {isPassed && <span className="badge badge-green">OK</span>}
                    {isDisqualified && <span className="badge badge-red">Hard Stop</span>}
                  </div>
                  <p className="question-text">{q.question}</p>
                  {q.helperText && <p className="muted question-helper">{q.helperText}</p>}
                </div>

                <div className="yes-no-group no-print" role="group" aria-label={`Question ${q.order}: ${q.title}`}>
                  <button
                    type="button"
                    className={`btn choice-btn ${
                      selected === 'yes' ? (isDisqualified ? 'choice-stop' : 'choice-ok') : ''
                    }`}
                    aria-pressed={selected === 'yes'}
                    onClick={() => onAnswerChange(q.id, 'yes')}
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    className={`btn choice-btn ${
                      selected === 'no' ? (isDisqualified ? 'choice-stop' : 'choice-ok') : ''
                    }`}
                    aria-pressed={selected === 'no'}
                    onClick={() => onAnswerChange(q.id, 'no')}
                  >
                    No
                  </button>
                </div>
              </div>

              {isDisqualified && (
                <div className="inline-stop-reason">
                  <strong>Out of v1 scope:</strong> {q.hardStopReason}{' '}
                  <span className="muted">({q.scopeRef})</span>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {evaluation.status === 'HARD_STOP' && (
        <section className="card verdict-card verdict-stop" role="alert">
          <h2>Gate 0 Result: Hard Stop — Please Consult a CA</h2>
          <p>
            One or more answers fall outside ITR Copilot&apos;s frozen v1 lanes, so{' '}
            <strong>Gate 1 is locked</strong> to prevent incorrect tax math or missing disclosures.
          </p>
          <ul className="checklist">
            {evaluation.hardStops.map((stop) => (
              <li key={stop.questionId}>
                <strong>
                  Q{stop.order} — {stop.title}:
                </strong>{' '}
                {stop.reason}
              </li>
            ))}
          </ul>
          <div className="link-row no-print" style={{ marginTop: 12 }}>
            <button type="button" className="btn" onClick={onOpenFaqs}>
              Why is this excluded? (Read FAQs)
            </button>
            <button type="button" className="btn" onClick={onResetAll}>
              Clear Answers &amp; Restart
            </button>
          </div>
        </section>
      )}

      {evaluation.status === 'ELIGIBLE' && evaluation.signOff && (
        <section className="card verdict-card verdict-pass" role="status">
          <h2>Gate 0 Result: Eligible for ITR Copilot (AY 2026–27)</h2>
          <p>
            All 10 checks passed for{' '}
            <strong>
              {taskMode === 'CREATE_PREVIEW'
                ? 'Task 1 — Create ITR-2 Preview Document'
                : 'Task 2 — Review / Audit an ITR Preview'}
            </strong>
            . Proceed to Gate 1 to build your personalized document checklist and drop files locally.
          </p>
          <div className="signoff-box">
            <div>
              <span className="muted">Assessment Year:</span> <code>{evaluation.signOff.assessment_year}</code>
            </div>
            <div>
              <span className="muted">Filing Window:</span> <code>{evaluation.signOff.filing_window}</code>
            </div>
            <div>
              <span className="muted">Sign-off SHA-256:</span>{' '}
              <code className="hash-text">{evaluation.signOff.answers_sha256}</code>
            </div>
          </div>
          <div className="link-row no-print" style={{ marginTop: 12 }}>
            <button type="button" className="btn btn-primary" onClick={onContinueToGate1}>
              Continue to Gate 1: Document Checklist →
            </button>
            <button type="button" className="btn" onClick={onContinueToHelper}>
              Open Free AI Helper
            </button>
            <button type="button" className="btn" onClick={onOpenFaqs}>
              Read Public FAQs
            </button>
          </div>
        </section>
      )}

      {evaluation.status === 'INCOMPLETE' && (
        <section className="card verdict-card verdict-neutral">
          <h2>Gate 0 Result: {evaluation.unansweredIds.length} Question(s) Remaining</h2>
          <p className="muted" style={{ marginBottom: 0 }}>
            Complete all 10 plain-English checks above to unlock your eligibility sign-off.
          </p>
        </section>
      )}
    </div>
  );
}
