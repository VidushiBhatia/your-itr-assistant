import { describe, expect, it } from 'vitest';
import { assertNoPiiLeak, redactFreeText, redactPayload } from '../src/privacy/redactor.js';

describe('redactPayload', () => {
  it('redacts sensitive fields while preserving financial numbers and metadata', () => {
    const input = {
      assessment_year: 'AY_2026_27',
      doc_id: 'DOC-001',
      currency: 'INR',
      name: 'Aarav Sample',
      pan: 'ABCDE1234F',
      aadhaar: '1234 5678 9012',
      dob: '1994-05-10',
      email: 'aarav.sample@example.com',
      phone: '+91 9876543210',
      employerName: 'Sample Listed Corp India Pvt Ltd',
      brokerAccountId: 'SCHW-99887766',
      gross_salary_inr: 2450000,
      hra_claimed_inr: 240000,
    };

    const result = redactPayload(input);
    const redactedObj = result.redacted as Record<string, unknown>;

    expect(redactedObj['assessment_year']).toBe('AY_2026_27');
    expect(redactedObj['doc_id']).toBe('DOC-001');
    expect(redactedObj['currency']).toBe('INR');
    expect(redactedObj['gross_salary_inr']).toBe(2450000);
    expect(redactedObj['hra_claimed_inr']).toBe(240000);
    expect(redactedObj['dob']).toBe('AGE_BAND_UNDER_60');
    expect(redactedObj['pan']).toMatch(/^\[PAN_\d+\]$/);
    expect(redactedObj['aadhaar']).toMatch(/^\[AADHAAR_\d+\]$/);
    expect(redactedObj['employerName']).toMatch(/^\[EMPLOYER_\d+\]$/);
    expect(redactedObj['brokerAccountId']).toMatch(/^\[BROKER_ACCOUNT_\d+\]$/);
    expect(result.replacementCount).toBe(8);

    const leakCheck = assertNoPiiLeak(result.redactedJson, result.extractedSecrets);
    expect(leakCheck.safe).toBe(true);
    expect(leakCheck.findings).toHaveLength(0);
  });

  it('catches embedded PAN/email/phone/IFSC inside free-text notes', () => {
    const input = {
      note: 'Employer TAN ABCD12345E paid via HDFC0001234; contact user@example.org or +91-9812345678, PAN ZZZPQ1122K',
    };

    const result = redactPayload(input);
    expect(result.redactedJson).not.toContain('ABCD12345E');
    expect(result.redactedJson).not.toContain('HDFC0001234');
    expect(result.redactedJson).not.toContain('user@example.org');
    expect(result.redactedJson).not.toContain('9812345678');
    expect(result.redactedJson).not.toContain('ZZZPQ1122K');
    expect(assertNoPiiLeak(result.redactedJson, result.extractedSecrets).safe).toBe(true);
  });
});

describe('redactFreeText and assertNoPiiLeak', () => {
  it('blocks unmasked PAN and known secrets', () => {
    const check = assertNoPiiLeak('Filer PAN is ABCDE1234F at AcmeCorp', ['AcmeCorp']);
    expect(check.safe).toBe(false);
    expect(check.findings.map((f) => f.category)).toContain('PAN');
    expect(check.findings.map((f) => f.category)).toContain('KNOWN_SECRET');
  });

  it('masks free-text patterns cleanly', () => {
    const out = redactFreeText('Aadhaar 2345-6789-0123 and PAN ABCDE1234F');
    expect(out.replacementCount).toBe(2);
    expect(out.redacted).toContain('[AADHAAR_REDACTED]');
    expect(out.redacted).toContain('[PAN_REDACTED]');
  });

  it('redacts granular Old Regime identifier fields (landlord, policy, insurer, 80G ARN)', () => {
    const result = redactPayload({
      landlordName: 'Ramesh Sample',
      policyNumber: 'LIC-99887766',
      insurerName: 'Example Health Co',
      doneePan: 'AAATX1234C',
      arn: '10BE-2026-000123',
      form10beArn: 'ARN-998877',
    });
    expect(result.replacementCount).toBe(6);
    expect(assertNoPiiLeak(result.redactedJson, result.extractedSecrets).safe).toBe(true);
  });
});
