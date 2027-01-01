# ITR Copilot

**ITR Copilot** is a **100% browser-only, local-first, zero-cost** tax preparation and auditing tool for Indian resident corporate employees filing **ITR-2 for AY 2026–27 (FY 2025–26)**.

- **No Python, no terminal, no installs:** Open a free GitHub Pages URL in any modern browser.
- **No paid LLM subscription:** Runs completely standalone offline using deterministic TypeScript tax math and native browser A4 Print-to-PDF.
- **Two seamless ways to access it:**
  1. **Guided Free LLM Playbook (`public/playbook.md` / `llms.txt` / `SKILL.md`):** Give one static link (or click **Copy Playbook**) to free **ChatGPT**, **Gemini**, **Claude**, or a personal AI agent to walk through Gate 0 eligibility and document checklists safely.
  2. **Private Browser Verifier & PDF Weblink:** Drop your AIS/TIS JSON, Form 16, broker Tax P&L, `MFCentral`, US brokerage exports, and SOT CSVs straight into the browser (`connect-src 'none'` on production builds — zero data leaves your device). Includes a **Free AI Helper** tab that visibly strips all PII before letting you copy optional second-opinion prompts to a free LLM.

## Phase 4 Complete — Ready for Phase 5 (US Equity, `Schedule FA` & `Form 67`)

The frozen v1 specifications, TypeScript/Vite static GitHub Pages monorepo, strict production CSP, client-side PII redactor + leak-check scanner, SOT CSV parsers (`USD SBI TTBR` & `US Stock Prices`), interactive **Gate 0 Entry Gate** (local profile cache + stale-profile warning and SHA-256 sign-off), **Gate 1 Document Checklist & Local Dropzone** (9 Yes/No toggles, Negative Declarations, SOT validation, raw tradebook hard-stop, Master Document Index `DOC-001`…), **Phase 3 Local Parsers & Cross-Source Discrepancy Engine** (`AIS`, `Form 16`, bank interest & quarterly dividends, broker Tax P&L + column mapper, `MFCentral`, `Schedule CFL`, Red/Yellow/Green/Hard-Stop matrix + Demo Pack), **Phase 4 Rule Freeze & Deterministic Tax Engine** (`Gate 2` rule freeze, `Agent A` Old vs New regime comparison, simple HRA `10(13A)`, `80CCD(2)`, `> ₹50L` surcharge & marginal relief, `Schedule AL` `> ₹1 Cr`, `Schedule TCS`/`EI`), **Public FAQs** (`public/guides/faq.md`), static LLM-readable playbook layer, and CI/GitHub Pages workflows are in place. See [docs/PLAN.md](docs/PLAN.md) for the **9-phase roadmap (Phase 0 – Phase 8)**.

## Two Ways to Use This Tool (Tasks)

- **Task 1 — Create an ITR-2 Preview Document (Filing Dossier):** Built from source documents across Gates 0–3, with a built-in option to **validate the Task 1 output** via Task 2's Red/Yellow/Green Auditor.
- **Task 2 — Review / Audit an ITR Preview:** Reconciles an existing draft/preview against source documents, `AIS`/`TIS`, `MFCentral`, and `ay_2026_27` rules. *(Exact accepted Task 2 input formats are marked TBD in [docs/SCOPE.md](docs/SCOPE.md) until Phase 7.)*

## Frozen v1 Scope Snapshot (`AY 2026–27`)

Read the full contract in [docs/SCOPE.md](docs/SCOPE.md).

- **Eligible filers:** Individual, age `< 60`, Resident & Ordinarily Resident (ROR, never moved out of India), salaried at listed companies or Indian subsidiaries of listed MNCs (single employer or job switch).
- **Filing window:** Timely original return u/s `139(1)` or **fee-free** revised return u/s `139(5)` filed on or before `31 Dec 2026` *(Budget 2026 extended statutory `139(5)` to `31 Mar 2027` with a `Sec 234I` fee — paid Jan–Mar 2027 revisions are referred to a CA in v1)*.
- **In-scope lanes:**
  - **Old vs New Tax Regime** automatic side-by-side comparison (Old Regime: **simple HRA `10(13A)`** + standard Form 16 deductions only)
  - **Salary (`Schedule S`)** — Form 16, multiple employers, Sec `17(2)` US RSU/ESPP perquisites, Corporate NPS u/s `80CCD(2)`
  - **Cross-source discrepancy checks** — `AIS`/`TIS` & **`Form 26AS`** vs Form 16 vs broker Tax P&L vs **`MFCentral`** vs US brokers vs draft ITR-2 JSON
  - **Other Sources (`Schedule OS`)** — savings/FD/RD interest, Indian & US dividends
  - **Indian Investments (`Schedule CG`, `112A`, `CFL`)** — listed equities (delivery only) & mutual funds strictly from **broker-generated Tax P&L reports** and `MFCentral` / CAMS / KFintech, plus **`Schedule CFL`** loss carry-forward
  - **US-Listed Foreign Equity (`USD` only)** — locked to **`E*TRADE`**, **`Charles Schwab`**, and **`Vested`** (`24m` LTCG `12.5%` `Sec 112`, no `₹1.25L` exemption; `Schedule FA` **CY 2025** Table A2/A3, `FSI`, `TR`, **ready-to-file `Form 67` generation** with **25% DTAA cap**, backed by SOT `USD SBI TTBR` & `US Stock Prices` CSVs)
  - **High-Income & Taxes Paid** — full **Surcharge (`> ₹50 Lakh`)** (marginal relief & `15%` cap on `111A`/`112`/`112A` & dividends, not foreign STCG), computed **`Schedule AL` (`> ₹1 Crore`)**, **`Schedule TCS`**, and **`Schedule EI`**
- **Hard stops (refer to a CA):** Age ≥ 60, NRI/RNOR, business/freelance/ITR-3/4, company directors/partners, **`Schedule HP`** (rental/let-out & home-loan `24(b)`), unlisted shares / **unlisted ESOPs**, **share buybacks (`Sec 2(22)(f)`)**, **SGBs, bonds/NCDs, REITs/InvITs**, **physical gold / real estate CG**, intraday/F&O/crypto, raw tradebooks without broker Tax P&L, complex `Rule 3B` retiral accretion (`> ₹7.5L/yr`), **foreign bank accounts** (`Table A1`), **`401(k)`/`IRA`**, non-US stocks/currencies, foreign brokers outside E\*TRADE/Schwab/Vested, belated/ITR-U/paid Jan–Mar 2027 revised returns (`Sec 234I`), and direct portal submission.

## Contributor Quickstart

*(End users do not install anything — they open the deployed GitHub Pages URL directly in a browser.)*

```bash
npm install
npm run dev        # Start local Vite dev server
npm run typecheck  # Type-check @itr-copilot/core and @itr-copilot/web
npm test           # Run Vitest unit & repository layout tests
npm run build      # Build production bundle (with connect-src 'none' CSP)
```

## Documentation

- [docs/SCOPE.md](docs/SCOPE.md) — Two-task model, Gate 0 eligibility contract, in-scope lanes, and hard-stop matrix
- [docs/PLAN.md](docs/PLAN.md) — Master plan, dual-mode delivery model, and 9-phase user-journey roadmap
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Single-repo GitHub Pages architecture (`public/` LLM layer + `packages/core` + `apps/web`)
- [docs/PRIVACY_SECURITY.md](docs/PRIVACY_SECURITY.md) — Browser-only CSP privacy, free LLM PII firewall, and Git hygiene
- [docs/TAX_RULES_SPEC.md](docs/TAX_RULES_SPEC.md) — `ay_2026_27` rule provenance, schedules, `Form 67`, `CFL`, and discrepancy rules
- [docs/PDF_SPECS.md](docs/PDF_SPECS.md) — A4 Filing Dossier, `Form 67` card & Red/Yellow/Green Audit Report specifications

## Repository Layout

- `.github/workflows/` — CI (`gitleaks`, typecheck, tests, build, CSP check) and GitHub Pages deploy
- `docs/` — Frozen specifications and scope contract
- `public/` — Static LLM-readable `llms.txt`, `playbook.md`, `guides/` (`faq.md`, `where-to-download.md`), and `rules/`
- `skills/itr-copilot/` — Portable `SKILL.md` for personal AI agents
- `reference/` — Public dated SOT manifest (`manifest.json`), `itr_schemas/`, `sbi_ttbr/`, and `stock_prices/`
- `packages/core/` — Pure TypeScript + Zod deterministic engine (`models/`, `privacy/`, `reference/`, `gates/`, `parsers/`, `reconcile/`, `utils/`, `tests/`)
- `apps/web/` — Vite + React static browser app & live Free AI Helper tab
- `tests/fixtures/` — Synthetic, obviously fictional test fixtures only (`synthetic_filer_01/`)
- `data/` — Local-only developer workspace; gitignored in full

## Core Safety Rules

1. Never commit a real PAN, Aadhaar number, bank statement, Form 16, AIS/TIS export, broker statement, or ITR JSON.
2. Never upload raw tax documents or unmasked PII into any free cloud LLM chat.
3. Put local developer working files only in `data/`.
4. Use deterministic parsing and tax math before any optional LLM review.
5. Enforce Gate 0 eligibility and Gate 1–2 approvals before running calculations.
