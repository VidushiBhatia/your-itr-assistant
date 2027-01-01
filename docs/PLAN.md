# ITR Copilot — Master Project Plan

## 1. Objective and Target Audience

Build a **100% browser-only, local-first, zero-cost** tax preparation and auditing tool for Indian resident corporate employees filing **ITR-2 for AY 2026–27 (FY 2025–26)**.

The authoritative scope contract—including the complete Gate 0 eligibility checklist, all 7 in-scope lanes, and every out-of-scope hard stop—lives in [SCOPE.md](SCOPE.md).

### Summary of Frozen v1 Scope (`AY 2026–27`)

- **Who:** Individual, age `< 60`, Resident & Ordinarily Resident (ROR) who never moved out of India, salaried employee of listed companies or Indian subsidiaries of listed MNCs (single employer or job switch).
- **Filing window:** Timely original return u/s `139(1)` or **fee-free** revised return u/s `139(5)` filed on or before `31 Dec 2026` *(intentional v1 boundary; Budget 2026 extended the statutory window to `31 Mar 2027` with a `Sec 234I` fee — referred to CA in v1)*.
- **Tax regimes:** Both **New (Sec 115BAC)** and **Old** tax regimes with automatic side-by-side comparison. Old Regime includes **simple HRA (`Sec 10(13A)`)** and standard Form 16 Chapter VI-A deductions only.
- **In-scope lanes:**
  1. Salary, Form 16 (single/multiple employers), Sec `17(2)` US RSU/ESPP perquisites, Corporate NPS u/s `80CCD(2)`, and simple HRA u/s `10(13A)`
  2. **Cross-source discrepancy checks** across `AIS`/`TIS`, Form 16, broker Tax P&L reports, `MFCentral`, US broker statements, and draft ITR-2 JSON
  3. Interest & dividends (`Schedule OS`) — savings, FD/RD, Indian & US dividends
  4. Listed Indian equities (delivery only) & mutual funds — **strictly via broker-generated Tax P&L reports** and `MFCentral` / CAMS / KFintech (`Schedule CG`, `112A`) + prior-year loss carry-forward (**`Schedule CFL`**, `CYLA`, `BFLA`)
  5. **US-listed stocks/ETFs (`USD` only)** locked to **`E*TRADE`**, **`Charles Schwab`**, and **`Vested`** (`24m` LTCG `12.5%` `Sec 112`, no `₹1.25L` exemption; `Schedule FA` Table A2 cash/sweeps & Table A3 lots for **CY 2025**, `Schedule FSI`, `Schedule TR`, and **ready-to-file `Form 67` generation** with 25% DTAA cap)
  6. High-income disclosures — full **Surcharge (`> ₹50 Lakh`)** (marginal relief & `15%` cap on `111A`/`112`/`112A` & dividends, not foreign STCG) + computed **`Schedule AL` (`> ₹1 Crore`)**
  7. TDS, **TCS (`Schedule TCS`)**, **`Form 26AS`**, **`Schedule EI`**, advance/self-assessment tax, and `Sec 234A/B/C` checks
- **Key hard stops (full matrix in [SCOPE.md](SCOPE.md)):** Age ≥ 60, NRI/RNOR, business/freelance/ITR-3/4, company directors/partners, **`Schedule HP`** (rental/let-out & home-loan `24(b)`), unlisted shares / **unlisted ESOPs**, **share buybacks (`Sec 2(22)(f)`)**, **SGBs, bonds/NCDs, REITs/InvITs**, **physical gold / real estate CG**, intraday/F&O/crypto, raw tradebooks without broker Tax P&L, **foreign bank accounts** (`Table A1`), **`401(k)`/`IRA`**, non-US stocks/currencies, foreign brokers outside E\*TRADE/Schwab/Vested, belated/ITR-U/paid Jan–Mar 2027 revised returns, and direct portal submission.

## 2. Access, Privacy, and Zero-Cost Mandate

1. **Browser-only for end users:** Open a free GitHub Pages URL in any modern browser. Zero Python, zero terminal, zero installs, zero coding agent required, and zero accounts.
2. **No LLM subscription required (\$0 cost to author and user):**
   - Runs **100% standalone offline in the browser** via deterministic TypeScript math, an isolated offline cross-checker (`Agent B` offline mode), and deterministic reconciliation (`Agent C`).
   - No backend server, no cloud database, and no paid LLM API keys.
3. **Dual entry points on one GitHub Pages site:**
   - **Guided Free LLM Playbook / Skill:** A single self-contained static Markdown file (`public/playbook.md`, ~10–15 KB) that free web LLMs (**ChatGPT Free**, **Gemini**, **Claude Free**) can read in one fetch, paired with a 1-click **Copy Playbook** button, `public/llms.txt`, modular rule/guide Markdown files, and `skills/itr-copilot/SKILL.md` for personal AI agents.
   - **Private Browser Verifier & PDF Weblink:** Static TypeScript + Vite app running solely in browser memory with a strict `Content-Security-Policy: connect-src 'none'` header (offline PWA). Includes a **"Free AI Helper"** tab with 1-click **Copy PII-Redacted Prompt** buttons, a visual redaction preview, and a **Paste LLM Reply** box for optional BYO-LLM second-opinion reconciliation.
4. **Hard privacy firewall:** The playbook explicitly forbids uploading raw Form 16, AIS/TIS JSON, ITR-2 JSON, broker/MFCentral statements, PAN, Aadhaar, or bank statements to any cloud LLM. All raw document parsing, PII redaction, and math happen locally inside the browser verifier.
5. **Repo hygiene:** Keep raw personal files out of Git (`data/` ignored), run gitleaks on pre-commit and CI, and use synthetic-only fixtures for all tests.

## 3. Core Workflows

### Four-Gate Pipeline

Every workflow enforces four strict sequential gates:

1. **Gate 0 — Eligibility Hard Stop:** Confirm filer profile, ROR residency, age `< 60`, listed-company salary, AY `2026–27`, timely/revised window, no `Schedule HP`, no foreign bank accounts/non-US assets, and zero out-of-scope triggers from [SCOPE.md](SCOPE.md). Stop immediately and refer to a CA on any failure.
2. **Gate 1 — Profile, Negative Declarations & Document Completeness:** Collect active income streams and negative declarations, verify broker Tax P&L / `MFCentral` / prior-year ITR JSON (for `Schedule CFL`), assign a Master Document Index (`DOC-001`, …), and run cross-source completeness checks against `AIS`/`TIS`.
3. **Gate 2 — Legal Scope & Rule Freeze:** Freeze `ay_2026_27` rules, applicable schedules (`S`, `OS`, `CG`, `112A`, `CFL`, `FA` A2/A3, `FSI`, `TR`, `AL` as triggered), `Form 67` generation applicability, and regime comparison settings, recording data and rule hashes.
4. **Gate 3 — Dual-Agent Calculation & Reconciliation:** Run isolated deterministic calculation (`Agent A`), independent verification (`Agent B` — offline clean-room checker by default, and/or optional free BYO-LLM reply via PII-stripped JSON), and cross-source discrepancy reconciliation (`Agent C`), hard-stopping on any unresolved delta.

### Task 1: Filing Dossier (A4 PDF)

Generate a traceable, copy-ready ITR-2 filing dossier with Gate 0–3 sign-off status, Old vs New regime comparison, Master Document Index, cross-source discrepancy summary (`AIS`/`TIS`, Form 16, Tax P&L, `MFCentral`, US brokers), one schedule card per applicable schedule (including `Schedule CFL`, `Schedule AL` when `> ₹1 Cr`, `Schedule TCS`/`EI`, and a **ready-to-file `Form 67` card** when FTC applies), **`USD → INR` SBI TTBR audit log**, dual-agent verification log, and a "Nothing Skipped" pre-submission checklist. Users also get a built-in option to **validate the Task 1 output** via Task 2's Red/Yellow/Green Auditor.

### Task 2: ITR Preview or JSON Auditor (A4 PDF)

Ingest a draft ITR-2 preview *(exact accepted input formats are marked **TBD** in [SCOPE.md](SCOPE.md) until Phase 7)* alongside source documents (`AIS`/`TIS`, Form 16, broker Tax P&L, `MFCentral`, E\*TRADE/Schwab/Vested statements) and produce a **Red / Yellow / Green** audit:

- **Green:** exact or rounding-compatible match across source documents, `AIS`/`TIS`, and `ay_2026_27` rules
- **Yellow:** ambiguous or judgment-based discrepancies (including potential `AIS` feedback candidates) requiring human confirmation
- **Red:** math, schedule, regime, `Form 67`, `CFL`, RSU cost-basis, missing-document, out-of-scope, or tax-compliance errors

## 4. Technical Strategy

- **Target runtime:** Static GitHub Pages site (`TypeScript + Vite + Zod`) — zero server, zero Python required for end users.
- **Pure core engine (`packages/core/`):** Canonical Zod schemas with full provenance, PII redactor, local file parsers (`AIS`/`TIS` JSON, `ITR-2` JSON, Form 16, broker Tax P&L, `MFCentral`, **`E*TRADE` / `Charles Schwab` / `Vested`**), `ay_2026_27` rule package, cross-source discrepancy engine, `Form 67` generator, deterministic `Agent A`, isolated offline `Agent B`, and `Agent C` reconciler.
- **LLM-readable static layer (`public/` + `skills/`):** `public/playbook.md`, `public/llms.txt`, `public/guides/*.md`, `public/rules/ay-2026-27.md`, and `skills/itr-copilot/SKILL.md` so both free web chats and personal AI agents can guide users accurately.
- **Native PDF output:** Fixed A4 HTML/CSS `@media print` templates rendered directly by the user's browser (`Print → Save as PDF`) — zero native OS PDF library installs.
- **Public reference data (`reference/`):** Tracked via `reference/manifest.json` with checksummed slots for the official AY 2026–27 ITR-2 JSON schema (`reference/itr_schemas/`), **`USD` historical SBI TTBR CSV** (`reference/sbi_ttbr/`), and **`US Stock/ETF Historical Prices CSV`** (`reference/stock_prices/`).

## 5. Phased Implementation Roadmap

The roadmap follows the **end-user journey** from eligibility check to printable A4 output, across **9 phases (Phase 0 – Phase 8)**.

### Phase 0 — Foundation, Privacy Shield & Playbook Shell *(Complete)*

- Freeze scope ([SCOPE.md](SCOPE.md)) and update all `docs/` specifications and `README.md`.
- Scaffold the TypeScript + Vite static GitHub Pages monorepo (`packages/core` + `apps/web`), CI workflow (`ci.yml` with gitleaks), and free GitHub Pages deployment (`deploy-pages.yml`).
- Enforce strict browser privacy via `Content-Security-Policy: connect-src 'none'` on production builds.
- Implement the client-side PII redactor (`@itr-copilot/core`) with automated leak-detection assertions and unit tests.
- Define **Source-of-Truth (SOT) CSV** schemas and `reference/manifest.json` for `AY 2026–27` (`ITR-2` schema, `USD SBI TTBR CSV`, and `US Stock/ETF Historical Prices CSV`).
- Publish the static LLM-readable layer: `public/llms.txt`, `public/playbook.md`, `public/guides/where-to-download.md`, `public/rules/ay-2026-27.md`, and `skills/itr-copilot/SKILL.md`.
- Add synthetic-only fixture pack in `tests/fixtures/synthetic_filer_01/`.

### Phase 1 — Entry Gate (Gate 0: *"Is this tool right for you?"*) *(Complete)*

- Ask 8–10 plain-English, jargon-free eligibility questions covering age `< 60`, full-year ROR residency (never moved out of India), salaried at listed companies / MNC Indian subsidiaries, no `Schedule HP` (rental or home-loan `24(b)`), no foreign bank accounts / `401(k)` / non-US assets, locked US brokers (`E*TRADE`, `Charles Schwab`, `Vested`), no unlisted ESOPs / F&O / crypto / SGBs / NCDs, and timely `139(1)` or revised `139(5)` window before `31 Dec 2026`.
- Return an instant **Eligible** pass (with deterministic SHA-256 sign-off fingerprint) or **Hard Stop + CA referral** in both the browser app and the Free LLM Playbook.
- Save user profiles in local browser cache (`localStorage`) so users can reuse previous answers without re-entering them, displaying a clear warning banner whenever an older cached profile is restored (with 1-click clear/restart).
- Maintain a **Public FAQs** section (`public/guides/faq.md`, also rendered in the in-app **FAQs** tab) updated through every phase to track all public, user-facing product decisions.

### Phase 2 — Guided Document Checklist & Local Dropzone (Gate 1: *"What files do you need?"*) *(Complete)*

- Provide simple Yes/No income toggles that auto-generate signed **Negative Declarations** for every inactive lane.
- Display step-by-step **"Where to download"** walkthroughs for `AIS`/`TIS` JSON, `Form 16`, Indian broker Tax P&L reports, `MFCentral`, `E*TRADE`/`Charles Schwab`/`Vested`, and prior-year ITR JSON (`Schedule CFL`).
- **Include Source-of-Truth (SOT) reference CSVs in the checklist** so every exchange rate and share price used has an auditable, checksummed SOT in the Master Document Index:
  - **`USD SBI TTBR CSV`** (`CY 2025` & `FY 2025–26` telegraphic transfer buying rates for Rule 115 conversions)
  - **`US Stock/ETF Historical Prices CSV`** (`CY 2025` & `FY 2025–26` daily USD closing/high prices for `Schedule FA` initial, peak, and closing values)
- Provide a local drag-and-drop inbox with automatic file classification (`DOC-001`, …) and a hard Gate 1 stop if broker Tax P&L or required SOT CSVs are missing.

### Phase 3 — Core Local Parsers & Cross-Source Discrepancy Engine (*"Do all your numbers agree?"*) *(Complete)*

- Build in-browser parsers for `AIS`/`TIS` JSON, `Form 16` (single/multi-employer), bank interest/dividends, broker-generated Tax P&L reports (plus a Tax P&L CSV column mapper — strictly no raw tradebooks), `MFCentral` / CAMS / KFintech statements, and prior-year ITR JSON (`Schedule CFL`).
- Build the side-by-side **Cross-Source Discrepancy Matrix** (`AIS`/`TIS` vs `Form 16` vs Broker Tax P&L vs `MFCentral`), classifying Red/Yellow deltas and identifying candidates for **AIS Feedback** on the Income Tax Portal.

### Phase 4 — Rule Freeze & Deterministic Tax Engine (`ay_2026_27` — Gate 2 & `Agent A`) *(Complete)*

- Freeze `ay_2026_27` rules, applicable schedules, and SHA-256 data/rule hashes.
- Implement deterministic calculations for **Old vs New Regime comparison** (simple HRA `10(13A)` & Corporate NPS `80CCD(2)`), `Schedule S`, `Schedule OS` (quarterly dividend breakup), `Schedule CG`, `Schedule 112A` (grandfathering & `₹1.25L` exemption), **`Schedule CFL`** (`CYLA`/`BFLA`/`CFL`), **`> ₹50L` Surcharge** (marginal relief & statutory caps), and **computed `Schedule AL`** as of `31 Mar 2026`.

### Phase 5 — US Equity (`E*TRADE`, `Charles Schwab`, `Vested`), `Schedule FA` & `Form 67` Generation *(Next)*

- Build locked US brokerage parsers (`USD` only) for **`E*TRADE`**, **`Charles Schwab`**, and **`Vested`** (RSUs, ESPPs, US-listed stocks/ETFs, and US dividends).
- Wire deterministic **`USD → INR` SBI TTBR Rule 115 lookup** and **US Stock Prices SOT lookup** with full provenance logging.
- Implement RSU/ESPP `Sec 17(2)` cost-basis double-taxation guard, `Schedule FA` (**CY 2025** Table A2/A3 only), `Schedule FSI`, `Schedule TR`, and **ready-to-file `Form 67` worksheet/card generation**.

### Phase 6 — Task 1 Output: Create ITR-2 Preview Document + Free AI Helper & Validation Handoff (Gate 3)

- Implement isolated offline **`Agent B`** (clean-room cross-checker) and **`Agent C`** (reconciler).
- Complete the **Free AI Helper** tab (visual PII-redaction preview, 1-click Copy Redacted Prompt for free ChatGPT/Gemini/Claude, and Paste-Back `Agent C` reconciler).
- Deliver the printable A4 **ITR-2 Preview Document PDF** (`@media print`) with copy-ready Schedule Cards, `Form 67` card, `USD → INR` FX audit log, and a **1-click "Validate this Preview"** handoff into Task 2.

### Phase 7 — Task 2 Output: Review / Audit an ITR Preview (Red / Yellow / Green Auditor)

- Finalize accepted Task 2 input formats (currently marked **TBD** in [SCOPE.md](SCOPE.md)).
- Parse the draft ITR preview, run field-by-field reconciliation against canonical source documents and `ay_2026_27` rules, and export the printable A4 **Red / Yellow / Green Audit PDF**.

### Phase 8 — Offline PWA Polish & Demo Mode

- Add offline PWA caching (works with Wi-Fi off), 1-click synthetic **Demo Mode** for both Task 1 and Task 2, local session Export/Resume JSON, and A4 print-layout polish.
