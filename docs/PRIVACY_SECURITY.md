# Privacy and Security

## Non-Negotiable Browser-Only Privacy Mandate

1. **Zero backend server:** The verifier app runs exclusively as static client-side JavaScript inside the user's browser on GitHub Pages. No server exists to receive, log, or store user tax files.
2. **Hard network block (`CSP`):** The verifier HTML ships with a strict `Content-Security-Policy: connect-src 'none'` header (and no third-party analytics, fonts, or CDNs), ensuring the browser itself blocks outbound network transfers. Users can even turn off Wi-Fi after loading the page (offline PWA).
3. **In-memory file parsing:** All PDF, XLSX, CSV, and JSON parsing runs locally in browser memory. Nothing is uploaded anywhere.
4. **No portal credentials:** The tool never asks for, stores, or accepts Income Tax Portal passwords, OTPs, or DSC tokens.
5. **Synthetic-only tests:** Automated tests and CI use exclusively synthetic, obviously fictional fixtures.

---

## Free LLM Privacy Firewall (BYO-LLM Safety)

Free tiers of cloud LLMs (**ChatGPT Free**, **Gemini**, **Claude Free**) may retain or train on user prompts. To protect users while keeping the experience free:

1. **Playbook / Skill prohibition:** `public/playbook.md` and `skills/itr-copilot/SKILL.md` explicitly forbid users from uploading raw Form 16, AIS/TIS JSON, ITR-2 JSON, broker PDFs, PAN, Aadhaar, or bank statements into any cloud LLM chat.
2. **Mandatory local PII redaction:** Before generating any copyable prompt in the **Free AI Helper** tab, `packages/core/src/privacy/` strips and replaces identifying fields with reversible-locally-only opaque tokens (e.g., `[PAN_REDACTED]`, `[ACCT_1]`, `[EMPLOYER_A]`, `[PROPERTY_1]`).
3. **Visual side-by-side redaction preview:** Users always inspect the exact masked payload before clicking **Copy PII-Redacted Prompt**.
4. **Automated leak-check assertion:** Before enabling the copy button, an automated scanner asserts that no unmasked PAN, Aadhaar, email, phone, account number, IFSC, or known identifier remains in the payload. If a pattern matches, copying is blocked.

### Minimum Fields Covered by PII Masking

- PAN and Aadhaar numbers
- Full name, father's name, date of birth (replaced with age band `< 60` only)
- Bank account, demat, DP ID, and foreign brokerage account identifiers
- IFSC / SWIFT / routing codes
- Passport details
- Full residential address & PIN code (plus landlord PAN and address if present on HRA receipts)
- Phone numbers and email addresses
- Employer TAN/CIN, broker account IDs, and transaction reference IDs when not required for reconciliation

---

## Git Hygiene (Repository Contributors)

- The repository ignores `data/` in full (reserved strictly for local developer testing — never committed).
- Raw export formats (`*.pdf`, `*.xlsx`, `*.xls`, `*.csv`, `*.json`) are ignored outside `reference/` and `tests/fixtures/` (plus static app manifests/configs as configured in `.gitignore`).
- **Gitleaks** runs via pre-commit and GitHub Actions CI and must pass before any code or fixture is committed.
- Synthetic fixtures in `tests/fixtures/` must use obvious fictional values (e.g., `ABCDE1234F`, `Sample Listed Corp Ltd`) and must never contain real numbers copied from source documents.

---

## Handling Accidental Leaks or Incidents

If a real personal document or secret is accidentally staged or committed:

1. Stop the commit or push immediately.
2. Remove the file from Git staging (`git rm --cached <file>`).
3. Rotate any affected credentials or API keys if applicable.
4. Rewrite repository history (e.g., `git filter-repo`) if a PII file or secret was already committed.
5. Verify `.gitignore` rules and run `gitleaks` before retrying.
6. If a user accidentally pasted raw PII into a free LLM chat, advise them to delete the conversation history immediately and disable model-training/chat-history settings in that provider.
