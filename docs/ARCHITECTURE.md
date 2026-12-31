# Architecture

## Canonical Data Model

All parsers normalize source documents into Pydantic schemas in `src/models/`. Canonical fields must retain source-document IDs, provenance, units, currency, and confidence.

Core model areas:

- Filer and residential profile
- Salary and perquisites
- Interest and dividend income
- Indian and foreign capital gains
- Foreign assets and accounts
- TDS, taxes paid, losses, and carry-forwards
- ITR schedule values and document citations

## Three-Gate Pipeline

1. **Gate 1 — Documents:** validate completeness and reconcile the filer profile.
2. **Gate 2 — Scope:** freeze the assessment year, ITR form, applicable schedules, and tax laws.
3. **Gate 3 — Calculations:** independently calculate, reconcile, and produce an audit trail.

No downstream gate may run until all upstream gate approvals exist.

## Dual-Agent Design

- **Agent A:** deterministic Python parsing and calculation engine.
- **Agent B:** isolated independent reasoning pass operating only on approved canonical and PII-stripped data.
- **Agent C:** reconciles field-level outputs and emits a hard stop for any unresolved delta.

The agents must not share working memory or mutable state. Canonical inputs and rule versions are hashed and recorded in the output.

## State and Storage

The local application uses files in `data/`. No backend database or cloud storage is required for v1. Canonical artifacts and gate approvals should be JSON and remain under `data/`.

## Output

HTML/CSS templates in `src/reports/` feed WeasyPrint or Playwright rendering. PDF output must include assessment-year, source-document citations, rule versions, and reconciliation status.

