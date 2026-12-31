import { describe, expect, it } from 'vitest';
import {
  GATE_0_QUESTIONS,
  createDemoEligibleGate0Answers,
  createEmptyGate0Answers,
  evaluateGate0,
  parseCachedGate0Profile,
} from '../src/gates/gate0.js';

describe('Gate 0 Entry Gate', () => {
  it('defines 10 unique questions', () => {
    expect(GATE_0_QUESTIONS).toHaveLength(10);
    const ids = new Set(GATE_0_QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(10);
  });

  it('returns INCOMPLETE with 0/10 answered for empty answers', () => {
    const result = evaluateGate0({
      answers: createEmptyGate0Answers(),
      taskMode: 'CREATE_PREVIEW',
      filingWindow: 'TIMELY_139_1',
    });
    expect(result.status).toBe('INCOMPLETE');
    expect(result.answeredCount).toBe(0);
    expect(result.totalCount).toBe(10);
    expect(result.unansweredIds).toHaveLength(10);
    expect(result.hardStops).toHaveLength(0);
    expect(result.signOff).toBeNull();
    expect(result.regimeNotice).toBeNull();
  });

  it('returns ELIGIBLE with a deterministic SHA-256 sign-off for demo answers', () => {
    const first = evaluateGate0({
      answers: createDemoEligibleGate0Answers(),
      taskMode: 'CREATE_PREVIEW',
      filingWindow: 'TIMELY_139_1',
    });
    const second = evaluateGate0({
      answers: createDemoEligibleGate0Answers(),
      taskMode: 'CREATE_PREVIEW',
      filingWindow: 'TIMELY_139_1',
    });

    expect(first.status).toBe('ELIGIBLE');
    expect(first.answeredCount).toBe(10);
    expect(first.hardStops).toHaveLength(0);
    expect(first.signOff).not.toBeNull();
    expect(first.signOff?.answers_sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(first.signOff?.answers_sha256).toBe(second.signOff?.answers_sha256);
  });

  it('triggers a HARD_STOP with a CA-referral reason for every single disqualifying answer', () => {
    for (const question of GATE_0_QUESTIONS) {
      const answers = createDemoEligibleGate0Answers();
      answers[question.id] = question.eligibleAnswer === 'yes' ? 'no' : 'yes';

      const result = evaluateGate0({
        answers,
        taskMode: 'CREATE_PREVIEW',
        filingWindow: 'TIMELY_139_1',
      });

      expect(result.status).toBe('HARD_STOP');
      expect(result.signOff).toBeNull();
      expect(result.hardStops).toHaveLength(1);
      expect(result.hardStops[0]?.questionId).toBe(question.id);
      expect(result.hardStops[0]?.reason.length).toBeGreaterThan(10);
    }
  });

  it('fails fast with HARD_STOP even when other questions are unanswered', () => {
    const answers = createEmptyGate0Answers();
    answers.has_schedule_hp = 'yes';
    const result = evaluateGate0({
      answers,
      taskMode: 'REVIEW_PREVIEW',
      filingWindow: 'TIMELY_139_1',
    });
    expect(result.status).toBe('HARD_STOP');
    expect(result.answeredCount).toBe(1);
    expect(result.unansweredIds).toHaveLength(9);
  });

  it('includes an Old Regime deadline reminder when revising a return', () => {
    const result = evaluateGate0({
      answers: createDemoEligibleGate0Answers(),
      taskMode: 'CREATE_PREVIEW',
      filingWindow: 'REVISED_139_5_BEFORE_DEC_31_2026',
    });
    expect(result.status).toBe('ELIGIBLE');
    expect(result.regimeNotice).toMatch(/Old Tax Regime/);
    expect(result.regimeNotice).toMatch(/139\(1\)/);
  });

  it('validates cached Gate 0 profiles and safely rejects bad data', () => {
    const validRaw = JSON.stringify({
      version: 1,
      assessment_year: 'AY_2026_27',
      profile_label: 'FY 2025-26 Check',
      saved_at: '2026-12-31T12:00:00.000Z',
      task_mode: 'CREATE_PREVIEW',
      filing_window: 'TIMELY_139_1',
      answers: createDemoEligibleGate0Answers(),
    });
    const parsed = parseCachedGate0Profile(validRaw);
    expect(parsed).not.toBeNull();
    expect(parsed?.profile_label).toBe('FY 2025-26 Check');

    expect(parseCachedGate0Profile('not json')).toBeNull();
    expect(parseCachedGate0Profile(JSON.stringify({ version: 2 }))).toBeNull();
  });
});
