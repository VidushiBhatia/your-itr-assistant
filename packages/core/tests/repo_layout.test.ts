import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const REPO_ROOT = resolve(import.meta.dirname, '../../..');

describe('Phase 0 repository layout', () => {
  it('contains all required docs, static LLM layer, reference metadata, and synthetic fixtures', () => {
    const required = [
      'README.md',
      'docs/SCOPE.md',
      'docs/PLAN.md',
      'docs/ARCHITECTURE.md',
      'docs/PRIVACY_SECURITY.md',
      'docs/TAX_RULES_SPEC.md',
      'docs/PDF_SPECS.md',
      'public/llms.txt',
      'public/playbook.md',
      'public/guides/faq.md',
      'public/guides/where-to-download.md',
      'public/rules/ay-2026-27.md',
      'skills/itr-copilot/SKILL.md',
      'reference/README.md',
      'reference/manifest.json',
      'reference/itr_schemas/README.md',
      'reference/sbi_ttbr/README.md',
      'reference/stock_prices/README.md',
      'tests/fixtures/README.md',
      'tests/fixtures/synthetic_filer_01/profile.json',
    ];

    const missing = required.filter((relPath) => !existsSync(resolve(REPO_ROOT, relPath)));
    expect(missing).toEqual([]);
  });

  it('keeps data/ ignored in .gitignore for privacy', () => {
    const gitignore = readFileSync(resolve(REPO_ROOT, '.gitignore'), 'utf8');
    expect(gitignore).toMatch(/^data\/$/m);
  });
});
