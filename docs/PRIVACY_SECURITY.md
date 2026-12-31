# Privacy and Security

## Non-Negotiable Rules

- All normal processing runs on localhost.
- Raw documents are never committed or uploaded to GitHub or third-party services.
- Real personal data stays in `data/`, which is gitignored.
- Automated testing uses only synthetic or fully anonymized fixtures.
- LLM reasoning, if enabled, receives PII-stripped fields and never receives source documents directly.

## Git Hygiene

The repository ignores PDF, XLSX, XLS, CSV, and JSON files outside `reference/` and `tests/fixtures/`. The `data/` directory is ignored in full. Gitleaks runs through pre-commit and must pass before code or fixtures are committed.

## PII Masking

Masking must cover, at minimum:

- PAN and Aadhaar
- Bank and demat account identifiers
- Passport details
- Full addresses
- Phone numbers and email addresses
- Employer, broker, and transaction identifiers when not needed for reconciliation

Synthetic fixtures must use obvious fictional values and must not accidentally include real numbers copied from source documents.

## Handling Incidents

If a real document is accidentally staged:

1. Stop the commit or push.
2. Remove the file from Git staging.
3. Rotate affected credentials if applicable.
4. Rewrite repository history when a secret or PII file was committed.
5. Verify gitleaks and the ignore rules before retrying.

