# ITR Copilot — Master Project Plan

## 1. Objective and Target Audience

Build a 100% local-first tax preparation and auditing tool for Indian resident corporate employees filing ITR-2.

### In-Scope Income Sources

- Salary, including Form 16 and Section 17(2) RSU/ESPP perquisites
- Savings account and fixed-deposit interest
- Indian mutual funds and listed Indian equities
- Foreign-listed RSUs and ESPPs
- International investing app statements
- Indian dividends

### Explicitly Out of Scope for v1

- Business or professional income and ITR-3
- Intraday trading and futures/options
- Virtual digital assets
- NRI or RNOR filing
- Unlisted Indian shares or company directorships
- Direct submission to the Income Tax Portal

## 2. Privacy and Security Mandate

1. Run exclusively on localhost.
2. Keep raw documents out of Git and any cloud service.
3. Prioritize deterministic parsing and calculation.
4. Send PII-stripped data only to a local or explicitly approved reasoning service.
5. Use synthetic fixtures for all tests and CI.

## 3. Core Workflows

### Task 1: First ITR Preview Dossier

The dossier pipeline uses three hard gates:

1. **Gate 1 — Profile and document completeness:** collect filer profile and negative declarations, review prior-year ITR continuity, assign a Master Document Index, and stop until every active income stream has source documents.
2. **Gate 2 — Legal scope and guardrails:** freeze the assessment year, tax rules, schedules, and external forms.
3. **Gate 3 — Dual-agent calculation and verification:** run isolated deterministic and independent reasoning paths, reconcile all fields, and stop on every delta.

The output is a traceable filing dossier with an executive summary, filer profile, schedule cards, verification logs, and a pre-submission checklist.

### Task 2: ITR Preview or JSON Auditor

Ingest an ITR-2 JSON first, or a preview PDF as fallback, together with source documents. Produce a Red/Yellow/Green audit:

- **Green:** exact or rounding-compatible match to source documents and active-year rules
- **Yellow:** ambiguous or judgment-based items requiring human confirmation
- **Red:** math, schedule, form, missing-document, or tax-compliance errors

## 4. Technical Strategy

- Normalize all inputs to Pydantic canonical models.
- Prefer machine-readable AIS, TIS, ITR-2 JSON, and broker exports.
- Isolate tax rules by assessment year.
- Render PDFs from HTML/CSS templates.
- Keep calculations deterministic and auditable.

## 5. Phased Implementation Roadmap

### Phase 0: Planning and Foundation — Current

- Finalize the architecture and Phase 0 specifications.
- Configure git ignores and gitleaks.
- Add synthetic fixture conventions.
- Add official ITR-2 schemas and historical SBI TTBR data.

### Phase 1: Auditor MVP

Build salary, bank interest, and TDS models, parsers, Gate 1-3 checks, and the first audit PDF.

### Phase 2: Indian Investments

Add CAMS/KFintech and broker parsers, Schedule CG, Schedule 112A, and Schedule OS rules.

### Phase 3: Foreign Assets and Equity

Add SBI TTBR lookup, RSU/ESPP/Vested parsers, Schedule FA, FSI, TR, and Form 67 checks.

### Phase 4: Filing Dossier

Add dual-agent calculation, reconciliation, schedule generation, and the complete dossier PDF.

### Phase 5: Local UI

Add a localhost interface for document indexing, gate approvals, and PDF export.

