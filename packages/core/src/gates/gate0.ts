import { z } from 'zod';
import {
  AssessmentYearSchema,
  FilingWindowSchema,
  TaskModeSchema,
  type FilingWindow,
  type TaskMode,
} from '../models/common.js';
import { sha256Hex } from '../utils/hash.js';

export const GATE_0_STORAGE_KEY = 'itr_copilot_gate0_profile_v1';

export const Gate0AnswerValueSchema = z.enum(['yes', 'no']);
export type Gate0AnswerValue = z.infer<typeof Gate0AnswerValueSchema>;

export const Gate0QuestionIdSchema = z.enum([
  'is_individual',
  'age_under_60',
  'is_ror_never_abroad',
  'valid_ay_and_window',
  'listed_company_salary_only',
  'is_director_or_partner',
  'has_schedule_hp',
  'has_foreign_bank_or_non_us',
  'has_unsupported_us_broker',
  'has_excluded_assets_or_income',
]);
export type Gate0QuestionId = z.infer<typeof Gate0QuestionIdSchema>;

export interface Gate0Question {
  id: Gate0QuestionId;
  order: number;
  title: string;
  question: string;
  helperText?: string;
  eligibleAnswer: Gate0AnswerValue;
  hardStopReason: string;
  scopeRef: string;
}

export const GATE_0_QUESTIONS: readonly Gate0Question[] = [
  {
    id: 'is_individual',
    order: 1,
    title: 'Personal Individual Return',
    question:
      'Are you filing your own personal tax return (not an HUF, trust, estate, or on behalf of a deceased person)?',
    eligibleAnswer: 'yes',
    hardStopReason:
      'Only personal individual returns (ITR-2) are supported. HUFs, trusts, estates, and deceased-person filings require a Chartered Accountant (CA).',
    scopeRef: 'docs/SCOPE.md §3.1',
  },
  {
    id: 'age_under_60',
    order: 2,
    title: 'Age Under 60',
    question:
      'Were you under age 60 for the entire financial year (1 Apr 2025 – 31 Mar 2026)?',
    helperText: 'If you turned 60 on or before 31 Mar 2026, select No.',
    eligibleAnswer: 'yes',
    hardStopReason:
      'Senior and super-senior citizen tax rules (age 60+, including Section 80TTB) are outside v1 scope. Please consult a CA.',
    scopeRef: 'docs/SCOPE.md §3.2',
  },
  {
    id: 'is_ror_never_abroad',
    order: 3,
    title: 'Always Lived in India (ROR)',
    question:
      'Have you always lived in India as an Indian resident (never an NRI/RNOR and never earned foreign salary)?',
    eligibleAnswer: 'yes',
    hardStopReason:
      'NRI, RNOR, split-year residency, returning Indians, and foreign-salary filings involve complex DTAA residency rules outside v1 scope. Please consult a CA.',
    scopeRef: 'docs/SCOPE.md §3.3',
  },
  {
    id: 'valid_ay_and_window',
    order: 4,
    title: 'Tax Year & Filing Window',
    question:
      'Is this for FY 2025–26 (AY 2026–27), and are you filing either on time (original return) or revising a timely return on or before 31 Dec 2026?',
    helperText:
      'v1 supports fee-free revised returns u/s 139(5) filed on or before 31 Dec 2026. Budget 2026 extended the statutory window to 31 Mar 2027 with a Sec 234I fee (₹1,000 / ₹5,000) — refer Jan–Mar 2027 revisions to a CA. Belated returns u/s 139(4), ITR-U, defective notices, and rectifications are not supported.',
    eligibleAnswer: 'yes',
    hardStopReason:
      'Only AY 2026–27 timely original returns u/s 139(1) or revised returns u/s 139(5) filed on or before 31 Dec 2026 are supported. Please consult a CA.',
    scopeRef: 'docs/SCOPE.md §2 & §3.4',
  },
  {
    id: 'listed_company_salary_only',
    order: 5,
    title: 'Listed-Company Salary Only',
    question:
      'Is your earned job income strictly salary from one or more listed companies or Indian subsidiaries of listed MNCs (with zero freelancing, consulting, or business income)?',
    helperText: 'Job switches with multiple Form 16s from listed companies are supported.',
    eligibleAnswer: 'yes',
    hardStopReason:
      'Business, freelance, consulting (ITR-3/ITR-4), and unlisted-employer equity scenarios are outside v1 scope. Please consult a CA.',
    scopeRef: 'docs/SCOPE.md §3.5',
  },
  {
    id: 'is_director_or_partner',
    order: 6,
    title: 'Company Director or Partner',
    question:
      'Were you a director of any company or a partner in a partnership firm / LLP during FY 2025–26?',
    eligibleAnswer: 'no',
    hardStopReason:
      'Company directors and partnership/LLP partners have mandatory extra disclosures and form rules outside v1 scope. Please consult a CA.',
    scopeRef: 'docs/SCOPE.md §3.6',
  },
  {
    id: 'has_schedule_hp',
    order: 7,
    title: 'Rental Income or Home Loan Interest',
    question:
      'Do you have rental income from a house/flat, or do you want to claim home-loan interest (Schedule HP / Section 24(b))?',
    helperText: 'Simple HRA tax saving for paying rent under the Old Regime IS supported.',
    eligibleAnswer: 'no',
    hardStopReason:
      'House Property (Schedule HP — rental income and home-loan interest u/s 24(b)) is deferred beyond v1. Only simple HRA (10(13A)) is supported; please consult a CA.',
    scopeRef: 'docs/SCOPE.md §3.7',
  },
  {
    id: 'has_foreign_bank_or_non_us',
    order: 8,
    title: 'Foreign Bank Accounts or Non-US Assets',
    question:
      'Do you have any standalone foreign bank account, foreign pension (such as 401(k)/IRA), foreign property, or stocks/ETFs outside the US (in non-USD currencies)?',
    helperText:
      'Select No if you only hold US-listed stocks/ETFs/RSUs/ESPPs in USD inside a brokerage account.',
    eligibleAnswer: 'no',
    hardStopReason:
      'Standalone foreign bank accounts (Schedule FA Table A1), foreign pensions (401(k)/IRA), foreign real estate, and non-US stocks/currencies are outside v1 scope. Please consult a CA.',
    scopeRef: 'docs/SCOPE.md §3.8',
  },
  {
    id: 'has_unsupported_us_broker',
    order: 9,
    title: 'US Brokerage Platform Check',
    question:
      'Do you hold US stocks, ETFs, RSUs, or ESPPs on any platform other than E*TRADE, Charles Schwab, or Vested?',
    helperText:
      'Select No if you have no US stocks at all, or if you only use E*TRADE, Charles Schwab, or Vested in USD.',
    eligibleAnswer: 'no',
    hardStopReason:
      'In v1, US equity support is locked strictly to E*TRADE, Charles Schwab, and Vested (USD only). Other foreign brokerages require a CA or future version.',
    scopeRef: 'docs/SCOPE.md §3.9',
  },
  {
    id: 'has_excluded_assets_or_income',
    order: 10,
    title: 'Excluded Assets & Special Income',
    question:
      'Did you have any of these in FY 2025–26: unlisted shares or private-startup ESOPs, share buybacks (Sec 2(22)(f)), SGBs, bonds/NCDs, REITs/InvITs, intraday trading, F&O, crypto/VDAs, sale of real estate or physical gold, lottery/gaming winnings, or agricultural income above ₹5,000?',
    eligibleAnswer: 'no',
    hardStopReason:
      'One or more excluded asset classes or special income streams (unlisted ESOPs, share buybacks u/s 2(22)(f), SGBs, bonds/NCDs, REITs/InvITs, intraday/F&O, crypto/VDAs, real estate/gold capital gains, gaming winnings, or agri income > ₹5,000) are outside v1 scope. Please consult a CA.',
    scopeRef: 'docs/SCOPE.md §3.10 & §5',
  },
];

export const Gate0AnswersSchema = z.object({
  is_individual: Gate0AnswerValueSchema.nullable(),
  age_under_60: Gate0AnswerValueSchema.nullable(),
  is_ror_never_abroad: Gate0AnswerValueSchema.nullable(),
  valid_ay_and_window: Gate0AnswerValueSchema.nullable(),
  listed_company_salary_only: Gate0AnswerValueSchema.nullable(),
  is_director_or_partner: Gate0AnswerValueSchema.nullable(),
  has_schedule_hp: Gate0AnswerValueSchema.nullable(),
  has_foreign_bank_or_non_us: Gate0AnswerValueSchema.nullable(),
  has_unsupported_us_broker: Gate0AnswerValueSchema.nullable(),
  has_excluded_assets_or_income: Gate0AnswerValueSchema.nullable(),
});
export type Gate0Answers = z.infer<typeof Gate0AnswersSchema>;

export function createEmptyGate0Answers(): Gate0Answers {
  return {
    is_individual: null,
    age_under_60: null,
    is_ror_never_abroad: null,
    valid_ay_and_window: null,
    listed_company_salary_only: null,
    is_director_or_partner: null,
    has_schedule_hp: null,
    has_foreign_bank_or_non_us: null,
    has_unsupported_us_broker: null,
    has_excluded_assets_or_income: null,
  };
}

export function createDemoEligibleGate0Answers(): Gate0Answers {
  return {
    is_individual: 'yes',
    age_under_60: 'yes',
    is_ror_never_abroad: 'yes',
    valid_ay_and_window: 'yes',
    listed_company_salary_only: 'yes',
    is_director_or_partner: 'no',
    has_schedule_hp: 'no',
    has_foreign_bank_or_non_us: 'no',
    has_unsupported_us_broker: 'no',
    has_excluded_assets_or_income: 'no',
  };
}

export type Gate0Status = 'INCOMPLETE' | 'ELIGIBLE' | 'HARD_STOP';

export interface Gate0HardStop {
  questionId: Gate0QuestionId;
  order: number;
  title: string;
  reason: string;
  scopeRef: string;
}

export interface Gate0SignOff {
  gate: 'GATE_0';
  assessment_year: 'AY_2026_27';
  task_mode: TaskMode;
  filing_window: FilingWindow;
  passed: true;
  answers_sha256: string;
}

export interface Gate0Evaluation {
  status: Gate0Status;
  answeredCount: number;
  totalCount: number;
  unansweredIds: Gate0QuestionId[];
  hardStops: Gate0HardStop[];
  regimeNotice: string | null;
  signOff: Gate0SignOff | null;
}

export function evaluateGate0(input: {
  answers: Gate0Answers;
  taskMode: TaskMode;
  filingWindow: FilingWindow;
}): Gate0Evaluation {
  const hardStops: Gate0HardStop[] = [];
  const unansweredIds: Gate0QuestionId[] = [];
  let answeredCount = 0;

  for (const question of GATE_0_QUESTIONS) {
    const answer = input.answers[question.id];
    if (answer === null || answer === undefined) {
      unansweredIds.push(question.id);
      continue;
    }
    answeredCount += 1;
    if (answer !== question.eligibleAnswer) {
      hardStops.push({
        questionId: question.id,
        order: question.order,
        title: question.title,
        reason: question.hardStopReason,
        scopeRef: question.scopeRef,
      });
    }
  }

  let status: Gate0Status;
  if (hardStops.length > 0) {
    status = 'HARD_STOP';
  } else if (unansweredIds.length > 0) {
    status = 'INCOMPLETE';
  } else {
    status = 'ELIGIBLE';
  }

  const regimeNotice =
    input.filingWindow === 'REVISED_139_5_BEFORE_DEC_31_2026'
      ? 'Revised return reminder: Switching to the Old Tax Regime is only permitted if your original return was filed on time u/s 139(1).'
      : null;

  let signOff: Gate0SignOff | null = null;
  if (status === 'ELIGIBLE') {
    const canonicalPayload = JSON.stringify({
      assessment_year: 'AY_2026_27',
      task_mode: input.taskMode,
      filing_window: input.filingWindow,
      answers: GATE_0_QUESTIONS.map((q) => [q.id, input.answers[q.id]]),
    });
    signOff = {
      gate: 'GATE_0',
      assessment_year: 'AY_2026_27',
      task_mode: input.taskMode,
      filing_window: input.filingWindow,
      passed: true,
      answers_sha256: sha256Hex(canonicalPayload),
    };
  }

  return {
    status,
    answeredCount,
    totalCount: GATE_0_QUESTIONS.length,
    unansweredIds,
    hardStops,
    regimeNotice,
    signOff,
  };
}

export const Gate0CachedProfileSchema = z.object({
  version: z.literal(1),
  assessment_year: AssessmentYearSchema,
  profile_label: z.string().max(80),
  saved_at: z.string().min(1),
  task_mode: TaskModeSchema,
  filing_window: FilingWindowSchema,
  answers: Gate0AnswersSchema,
});
export type Gate0CachedProfile = z.infer<typeof Gate0CachedProfileSchema>;

export function parseCachedGate0Profile(rawJson: string): Gate0CachedProfile | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const result = Gate0CachedProfileSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
