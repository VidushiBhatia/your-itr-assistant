import { z } from 'zod';

export const AssessmentYearSchema = z.literal('AY_2026_27');
export type AssessmentYear = z.infer<typeof AssessmentYearSchema>;

export const CurrencySchema = z.enum(['INR', 'USD']);
export type Currency = z.infer<typeof CurrencySchema>;

export const DocIdSchema = z.string().regex(/^DOC-\d{3,}$/, 'Doc ID must match DOC-001 format');
export type DocId = z.infer<typeof DocIdSchema>;

export const ConfidenceSchema = z.enum(['exact', 'parsed_high', 'parsed_review', 'manual']);
export type Confidence = z.infer<typeof ConfidenceSchema>;

export const AuditSeveritySchema = z.enum(['GREEN', 'YELLOW', 'RED', 'HARD_STOP']);
export type AuditSeverity = z.infer<typeof AuditSeveritySchema>;

export const TaskModeSchema = z.enum(['CREATE_PREVIEW', 'REVIEW_PREVIEW']);
export type TaskMode = z.infer<typeof TaskModeSchema>;

export const ProvenanceSchema = z.object({
  doc_id: DocIdSchema,
  source_file: z.string().min(1),
  source_locator: z.string().min(1),
  currency: CurrencySchema,
  confidence: ConfidenceSchema,
  sha256: z.string().regex(/^[a-f0-9]{64}$/i).optional(),
});
export type Provenance = z.infer<typeof ProvenanceSchema>;

export const FilingWindowSchema = z.enum(['TIMELY_139_1', 'REVISED_139_5_BEFORE_DEC_31_2026']);
export type FilingWindow = z.infer<typeof FilingWindowSchema>;

export const SupportedUsBrokerSchema = z.enum(['ETRADE', 'CHARLES_SCHWAB', 'VESTED']);
export type SupportedUsBroker = z.infer<typeof SupportedUsBrokerSchema>;
