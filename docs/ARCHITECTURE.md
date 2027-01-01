# Architecture

## Overview: Single-Repo, Two-Layer GitHub Pages Design

ITR Copilot ships as a single repository deployed automatically to **free GitHub Pages** with **zero backend server** and **zero paid LLM dependencies**. End users need only a modern web browser.

```text
your-itr-assistant/
├── .github/workflows/          # ci.yml (gitleaks, typecheck, test, build) & deploy-pages.yml
├── docs/                       # Frozen project specs (SCOPE, PLAN, ARCHITECTURE, PRIVACY, TAX_RULES, PDF)
├── public/                     # Static LLM-readable layer served directly on GitHub Pages
│   ├── llms.txt                # Index for LLMs & agents
│   ├── playbook.md             # Single-file walkthrough for free web LLMs
│   ├── guides/                 # where-to-download.md
│   └── rules/                  # ay-2026-27.md (human + LLM readable rule summary)
├── skills/itr-copilot/         # Portable SKILL.md for personal AI agents
├── reference/                  # Public dated SOT manifest & folders (itr_schemas/, sbi_ttbr/, stock_prices/)
│   ├── manifest.json           # Tracks dataset status, expected columns & checksums
│   ├── itr_schemas/            # Official AY 2026–27 ITR-2 JSON schema
│   ├── sbi_ttbr/               # Historical USD SBI TTBR CSV
│   └── stock_prices/           # Historical USD US stock/ETF prices CSV
├── packages/core/              # Pure TypeScript + Zod deterministic engine (no DOM / no network)
│   ├── src/
│   │   ├── models/             # Canonical schemas & provenance types (Phase 0+)
│   │   ├── privacy/            # PII redactor, tokenizer & leak-check assertions (Phase 0)
│   │   ├── reference/          # SOT CSV parsers & Rule 115 / CY 2025 lookups (Phase 0)
│   │   ├── parsers/            # (Phases 3 & 5) AIS/TIS, Form 16, Tax P&L, MFCentral, E*TRADE/Schwab/Vested
│   │   ├── rules/ay_2026_27/   # (Phases 4–5) Frozen rules, HRA, CFL, surcharge, AL, USD FX, Form 67
│   │   ├── gates/              # (Phases 1–6) Gate 0–3 state machine & validation
│   │   ├── agents/             # (Phases 4–7) Agent A, offline Agent B, Agent C reconciler
│   │   └── reports/            # (Phases 6–7) Shared data builders for Audit, Dossier & Form 67
│   └── tests/                  # Vitest unit tests (redactor, SOT lookups, repo layout)
├── apps/web/                   # Vite + React static browser app (GitHub Pages, CSP connect-src 'none')
│   └── src/                    # Phase 0 4-tab shell + live Free AI Helper
└── tests/fixtures/             # Synthetic-only test fixtures (synthetic_filer_01/)
```

---

## Layer 1: Static LLM-Readable Layer

- **`public/playbook.md`**: Single self-contained Markdown file designed so free web chats (**ChatGPT Free**, **Gemini**, **Claude Free**) can fetch the entire Gate 0–3 walkthrough in **one request** (free chats often fail to traverse multi-folder GitHub links).
- **1-click "Copy Playbook" button** on the web app landing page supports free LLMs that do not support URL fetching.
- **`public/llms.txt`**, **`public/guides/*.md`**, and **`public/rules/ay-2026-27.md`**: Modular static Markdown references for deeper lookups (including exact download instructions for Broker Tax P&L reports, `MFCentral`, `E*TRADE`, `Charles Schwab`, `Vested`, and `AIS`/`TIS`).
- **`skills/itr-copilot/SKILL.md`**: Portable skill wrapper for personal AI agents (Claude Code, Antigravity, Cursor, Codex, Gemini CLI) that routes all parsing and math to the browser verifier and never asks users to paste raw PII.

---

## Layer 2: 100% Client-Side Browser App

- **Core Engine (`packages/core/`):** Pure TypeScript + Zod, completely decoupled from the DOM and browser APIs so it can be unit-tested independently.
- **Web App (`apps/web/`):** Lightweight Vite static bundle served with a strict `Content-Security-Policy: connect-src 'none'` header so the browser blocks any outbound data transmission. Works offline as a PWA.
- **Four primary tabs:**
  1. **Eligibility & Intake (Gate 0 & Gate 1):** Pass/fail Gate 0 checklist (including no `Schedule HP`, no foreign bank accounts, `USD`/US-only check), negative declarations, drag-and-drop local file inbox, built-in "Where to download" guidance, generic Tax P&L CSV column mapper, and Demo Mode.
  2. **Scope & Rules (Gate 2):** Locks `ay_2026_27`, applicable schedules, `Form 67` generation eligibility, regime settings, and input/rule hashes.
  3. **Audit & Dossier (Gate 3):** Runs Agent A, offline Agent B, and Agent C; displays cross-source discrepancy findings (`AIS`/`TIS` vs Form 16 vs Tax P&L vs `MFCentral` vs US brokers), Old vs New regime comparison, `Schedule CFL`, `Schedule TCS`/`EI`, ready-to-file **`Form 67` card**, `Schedule AL` (if `> ₹1 Cr`), and 1-click A4 Print/Save-as-PDF reports.
  4. **Free AI Helper:** Visual side-by-side PII redaction preview, 1-click **Copy Redacted Prompt** buttons (missing-doc guide, Agent B sanity check, plain-English Red/Yellow/AIS-discrepancy explainer), **Paste LLM Reply** box for Agent C reconciliation, and quick links to free ChatGPT / Gemini / Claude.

---

## Canonical Data Model

All local parsers normalize source files into Zod schemas in `packages/core/src/models/`. Every canonical field must retain:

- `doc_id` (Master Document Index reference, e.g., `DOC-001`)
- `source_locator` (sheet/row/JSON path/page reference)
- `currency` (`INR` or `USD` only) and `units`
- `confidence` (`exact`, `parsed_high`, `parsed_review`, `manual`)
- `provenance` hash tying values to source inputs

Core schema areas covering all frozen v1 lanes in [SCOPE.md](SCOPE.md):

- Gate 0 eligibility & negative declarations
- Filer & ROR residential profile (age `< 60`, filing type `139(1)`/`139(5)`)
- Salary, multiple employers / job switches, Sec `17(2)` US RSU/ESPP perquisites, `80CCD(2)`, and **simple HRA (`10(13A)`)**
- Interest & dividends (`Schedule OS`, including quarterly breakup & US dividends)
- **`MFCentralStatement`** & broker-generated **Tax P&L** canonical summaries (`Schedule CG`, `112A`) — strictly summary/reported lots, never reconstructed raw tradebooks
- **`ScheduleCFL`** (prior-year capital loss carry-forward, `CYLA`, `BFLA`, verified from timely prior-year ITR JSON)
- US-listed RSUs/ESPPs/equities (`E*TRADE`, `Charles Schwab`, `Vested`), **`USD → INR` SBI TTBR** conversions, `Schedule FA` (`CY 2025` **Table A2/A3 only**), `Schedule FSI`, and `Schedule TR`
- **`Form67Payload`** (ready-to-file India–US DTAA fields, USD & INR income/tax withheld, FTC cap, supporting `Doc ID`s)
- **`CrossSourceDiscrepancy`** (normalized side-by-side mismatches across `AIS`/`TIS`, Form 16, Broker Tax P&L, `MFCentral`, US broker statements, and draft ITR-2 JSON, with Red/Yellow severity and resolution action)
- Old vs New regime comparison, `> ₹50L` Surcharge breakdown, and computed `Schedule AL` (`> ₹1 Cr`)
- TDS (`TDS1`/`TDS2`), advance/self-assessment tax (`IT`), and ITR-2 schedule mappings

---

## Four-Gate Pipeline

```text
Gate 0 (Eligibility) ──► Gate 1 (Documents) ──► Gate 2 (Rule Freeze) ──► Gate 3 (Dual-Agent Calc)
       │                        │                        │                         │
   Hard Stop                Hard Stop                Hard Stop                 Hard Stop
  (CA referral)         (missing Tax P&L /       (unhashed rules)          (unresolved delta /
                         source stream)                                    discrepancy)
```

No downstream gate may execute until all upstream gates have explicit passing state and recorded sign-off hashes.

---

## Dual-Agent Design (Zero Paid Backend)

- **Agent A (Deterministic Engine):** Pure TypeScript parsing, cross-source discrepancy detection (`AIS`/`TIS` vs Form 16 vs Broker Tax P&L vs `MFCentral` vs US brokers), `ay_2026_27` tax calculation, and **`Form 67`** payload generation in `packages/core/`.
- **Agent B (Independent Verification — Two Zero-Cost Modes):**
  1. **Offline Built-In Verifier (Default — no LLM required):** An isolated clean-room TypeScript module with zero shared state or calculation helpers with Agent A. Cross-verifies totals via alternative formulas, cross-schedule identities, `AIS`/`MFCentral`/broker totals, `Schedule CFL` expiry rules, RSU cost-basis checks, `Form 67` FTC caps, and `CY 2025` Schedule FA Table A2/A3 checks.
  2. **Optional Free BYO-LLM Pass:** User copies PII-stripped canonical JSON from the **Free AI Helper** tab into free ChatGPT, Gemini, or Claude and pastes the structured JSON reply back into the verifier.
- **Agent C (Deterministic Reconciler):** Compares Agent A vs Agent B, aggregates cross-source discrepancies (and compares against draft ITR-2 JSON in Task 2), and emits a hard stop for every unresolved Red delta.

Agents never share mutable state. Canonical inputs, reference dataset checksums, and rule-package versions are SHA-256 hashed and printed in every report.

---

## Client-Side State & Storage

- **Runtime processing:** Pure browser memory — files never leave the user's device.
- **Optional persistence:** Local browser `IndexedDB` (cleared on user request) or user-initiated **Export / Import Session JSON** download so filers can pause and resume at any gate.
- **Zero backend:** No API server, database, analytics tracker, or cloud storage.
- **Local repo work (`data/`):** Gitignored for developer testing with local files only.

---

## Output & PDF Rendering

Printable fixed-A4 HTML/CSS templates render directly in the browser using `@media print` (**Print → Save as PDF**), eliminating native OS PDF dependencies (no WeasyPrint/Pango/Cairo/GTK required). Every generated report prints the assessment year (`AY 2026–27`), generation timestamp, app version, SHA-256 data hash, rule version, and full source-document citations.
