# ITR Copilot

ITR Copilot is a 100% local-first tax preparation and auditing tool for Indian resident corporate employees filing ITR-2. It generates a traceable filing dossier and a red/yellow/green ITR preview audit, while keeping raw financial documents on the user's machine.

## Phase 0 status

The repository is initialized with the planning and architecture documents, privacy guardrails, and placeholder Python package structure. Calculation and UI implementations are planned for later phases.

## Quickstart

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -e ".[dev]"
pre-commit install
pytest
```

All document processing happens locally. Do not run the application against production personal data before the privacy and parsing controls in [docs/PRIVACY_SECURITY.md](docs/PRIVACY_SECURITY.md) are implemented.

## Repository layout

- `docs/` - scope, architecture, privacy, PDF, and tax-rule specifications
- `data/` - local-only real documents and generated outputs; never commit this directory
- `reference/` - public SBI TTBR data and official ITR schemas
- `src/` - application and tax-calculation implementation
- `tests/fixtures/` - synthetic, anonymized test data only

## Core safety rules

1. Never commit a real PAN, Aadhaar number, bank statement, Form 16, AIS/TIS export, broker statement, or ITR JSON.
2. Put real working documents only in `data/`.
3. Use synthetic or fully masked fixtures for tests.
4. Use deterministic parsing and math before any LLM reasoning.
5. Require complete source-document and rule sign-off before calculations.

