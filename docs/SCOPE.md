# v1 Scope Contract (Frozen)

This document is the authoritative scope contract for **ITR Copilot v1**. Every workflow—both the Free LLM Playbook (`public/playbook.md` / `SKILL.md`) and the Private Browser Verifier Weblink—must enforce these boundaries via **Gate 0** before collecting any documents or performing calculations.

---

## 1. Two Ways to Use This Tool (Tasks)

### Task 1 — Create an ITR-2 Preview Document (Filing Dossier)

- The user supplies their source documents (`Form 16`, `AIS`/`TIS`, broker-generated Tax P&L, `MFCentral`, `E*TRADE`/`Charles Schwab`/`Vested`, and prior-year ITR JSON if claiming `Schedule CFL`).
- The tool runs Gates 0–3 and generates a complete, copy-ready **ITR-2 Preview Document** (schedule-by-schedule values, Old vs New regime comparison, cross-source discrepancy check, `Schedule CFL`, `Schedule AL` if `> ₹1 Cr`, and ready-to-file `Form 67` if applicable).
- **Built-in validation option:** Users who complete Task 1 get a direct option to **validate the Task 1 output** through Task 2's Red/Yellow/Green Auditor — either immediately against their source documents or after entering values into the Income Tax Portal and exporting a portal draft.

### Task 2 — Review / Audit an ITR Preview

- The user supplies an existing ITR-2 preview/draft alongside their source documents.
- The tool reconciles every field against source documents, `AIS`/`TIS`, `MFCentral`, and `ay_2026_27` rules, producing a **Red / Yellow / Green Audit Report**.
- **Accepted inputs for Task 2 (TBD — to be finalized later):** The exact accepted input formats for Task 2 (e.g., official Income Tax Portal `ITR-2 JSON`, portal preview PDF, third-party/CA preview PDF, and/or Task 1 preview export) will be finalized in this section before Task 2 implementation begins.

---

## 2. Assessment Year & Filing Window

| Dimension | In Scope for v1 | Out of Scope (Hard Stop) |
|---|---|---|
| **Assessment Year** | **AY 2026–27** (FY 2025–26: `1 Apr 2025 – 31 Mar 2026`) | Any prior or future AY in v1 |
| **Schedule FA Reporting Period** | **Calendar Year 2025** (`1 Jan 2025 – 31 Dec 2025`) | Mixing FY dates into Schedule FA |
| **Foreign Currency & Market** | **US-listed stocks & ETFs in `USD` only** | Non-US stocks, foreign bank accounts, or any non-US currency |
| **ITR Form** | **ITR-2** (Individual only) | ITR-1, ITR-3, ITR-4, ITR-5, ITR-6, ITR-7 |
| **Filing Type & Window** | **Timely Original Return u/s 139(1)** OR **fee-free Revised Return u/s 139(5) filed on or before 31 Dec 2026** *(intentional v1 boundary)* | Belated return u/s 139(4) (closed 31 Dec 2026), paid Jan–Mar 2027 revised return (`Sec 234I` fee ₹1,000/₹5,000 under Budget 2026 statutory window to `31 Mar 2027`), Updated return (ITR-U u/s 139(8A)), Defective return response u/s 139(9), scrutiny/reassessment notices, or rectifications u/s 154 |

> **Regime deadline note:** Opting out of the default New Tax Regime (to choose the Old Tax Regime) requires filing the original return timely on or before the u/s 139(1) due date. A revised return u/s 139(5) cannot make a first-time Old Regime election if the original return was belated.

---

## 3. Gate 0 Eligibility Contract (Pass / Fail Checklist)

Before uploading files or answering income prompts, the user must confirm **all** of the following. Any **"No"** triggers an immediate **Gate 0 Hard Stop** with a plain-English explanation and a Chartered Accountant (CA) referral.

1. Are you filing as an **Individual** (not HUF, trust, estate, or deceased person)?
2. Were you **under age 60** throughout FY 2025–26 (not a senior or super-senior citizen)?
3. Are you **Resident and Ordinarily Resident (ROR)** in India, lived in India, and **never moved out of India** (no NRI, RNOR, split-year residency, or foreign salary)?
4. Is your filing **AY 2026–27**, and is it either a **timely original return u/s 139(1)** or a **fee-free revised return u/s 139(5) on or before 31 Dec 2026**?
5. Is your primary earned income **salary from one or more listed companies (or Indian subsidiaries of listed MNCs)** — with zero business, freelance, or consulting income?
6. Confirm you are **not a director of any company** and **not a partner in any partnership firm / LLP**.
7. Confirm you have **zero House Property income/loss claims** (`Schedule HP` — no rental/let-out property income and no home-loan interest deduction u/s `24(b)`). *(Simple HRA exemption u/s `10(13A)` is supported.)*
8. Confirm you have **zero standalone foreign bank accounts** (`Schedule FA` Table A1), **zero `401(k)` / `IRA` / foreign pensions**, and **zero non-US stocks or non-US currencies**.
9. Confirm any foreign equity / RSU / ESPP / US ETF holdings are strictly **US-listed (`USD`)** on one or more of the three supported platforms: **`E*TRADE`**, **`Charles Schwab`**, or **`Vested`**.
10. Confirm you have **zero** other out-of-scope items listed in Section 5 (no unlisted shares or unlisted ESOPs, share buybacks u/s `2(22)(f)`, SGBs, bonds/NCDs, REITs/InvITs, intraday, F&O, crypto/VDAs, physical gold/real estate capital gains, or agricultural income `> ₹5,000`).

---

## 4. In-Scope Lanes (ITR-2)

### Lane 1 — Tax Regimes & Automatic Comparison
- **New Tax Regime (Sec 115BAC — default)** AND **Old Tax Regime**, with an automatic side-by-side tax-saving comparison and clear recommendation.
- **New Regime deductions in scope:**
  - Standard deduction (`₹75,000` for AY 2026–27)
  - Corporate NPS — Employer contribution u/s `80CCD(2)`
- **Old Regime deductions in scope (simple salaried deductions only):**
  - Standard deduction (`₹50,000`)
  - **Simple HRA exemption u/s `10(13A)`** (backed by Form 16 / rent paid & basic salary)
  - LTA u/s `10(5)` (as certified in Form 16)
  - Chapter VI-A: `80C`, `80CCD(1B)`, `80CCD(2)`, `80D`, `80TTA`, standard `80G` donations
- *Explicitly excluded from Lane 1:* `Schedule HP` (rental/let-out income and home-loan interest u/s `24(b)`).

### Lane 2 — Salary & Perquisites (`Schedule S`)
- Form 16 (Part A & Part B) from **listed companies or Indian subsidiaries of listed MNCs**.
- **Single employer OR job switch / multiple employers** in FY 2025–26 (combined slab income, single standard deduction cap, combined TDS reconciliation, shortfall warning).
- Section `17(2)` perquisites for **listed US employer RSUs and ESPPs**.
- Corporate NPS employer contribution u/s `80CCD(2)` and simple HRA exemption u/s `10(13A)`.

### Lane 3 — Cross-Source Discrepancy Reconciliation (`AIS`/`TIS`, Forms & Tools)
- First-class discrepancy detection across all uploaded documents and external statements:
  - **AIS / TIS** vs **Form 16** (gross salary, Sec `17(2)` perquisites, TDS)
  - **AIS / TIS** vs **Broker-generated Tax P&L reports** vs **`MFCentral`** consolidated mutual fund / capital-gains & dividend statements (missing folios/brokers, STCG/LTCG mismatches, dividend mismatches, SFT reporting gaps)
  - **Multiple Form 16s** (job-switch overlap, duplicate standard deduction, TDS shortfall)
  - **Form 16 Sec `17(2)` RSU/ESPP FMV** vs **`E*TRADE` / `Charles Schwab` / `Vested`** sale cost basis
  - **Draft ITR-2 JSON** vs **Reconciled canonical values** (Task 2 Audit)
- Every mismatch is surfaced side-by-side with `Doc ID`s, Red/Yellow severity, and actionable resolution steps (including when to submit AIS feedback on the Income Tax Portal).

### Lane 4 — Other Sources (`Schedule OS`)
- Savings account interest and Fixed / Recurring Deposit (FD/RD) interest.
- Indian equity and mutual fund dividends (with quarterly breakup for `Sec 234C` interest computation).
- US dividends from US-listed equities and ETFs (converted `USD → INR` via SBI TTBR).

### Lane 5 — Indian Capital Gains & Loss Carry-Forward (`Schedule CG`, `Schedule 112A`, `CYLA`/`BFLA`/`CFL`)
- Listed Indian equities (**delivery trades only**) and Indian mutual funds (equity-oriented and debt/other schemes).
- **Strictly broker-generated Tax P&L reports** (and **`MFCentral`** / CAMS / KFintech capital-gains statements) — v1 **does not** reconstruct FIFO/lot matching from raw tradebooks or contract notes.
- Section `112A` grandfathering check (pre-31 Jan 2018 acquisitions) and `₹1.25L` annual LTCG exemption.
- **Prior-year capital loss carry-forward & set-off (`Schedule CFL`, `CYLA`, `BFLA`)** verified from a timely-filed prior-year ITR JSON.

### Lane 6 — US-Listed Foreign Equity, Schedule FA & `Form 67` Generation (`Schedule CG`, `FA`, `FSI`, `TR`, `Form 67`)
- **Strictly US-listed stocks and ETFs (`USD` only)** across three locked platforms:
  - **`E*TRADE`** (RSUs, ESPPs, US stocks/ETFs)
  - **`Charles Schwab`** (RSUs, ESPPs, US stocks/ETFs)
  - **`Vested`** (US stocks/ETFs)
- **US equity holding period & tax rates:** Because US-listed shares/ETFs are not traded on a recognized Indian stock exchange (no STT), **`> 24 months`** = LTCG @ **`12.5%` u/s `Sec 112`** (no indexation, **no `₹1.25L` exemption**); **`≤ 24 months`** = STCG @ applicable **slab rate**.
- **RSU/ESPP cost-basis protection:** Cross-checks Form 16 Section `17(2)` perquisite FMV against broker sale cost basis to flag double taxation risk.
- **Schedule FA (`CY 2025`: `1 Jan – 31 Dec 2025`):** Brokerage custodial accounts (**Table A2**) and US-listed equity holdings (**Table A3**) on E\*TRADE, Charles Schwab, and Vested — initial value, peak value, closing value, and gross proceeds/dividends in INR via **USD SBI TTBR**. *(Standalone foreign bank accounts — Table A1 — are strictly out of scope.)*
- **Source-of-Truth (SOT) reference CSVs (Gate 1):** Every US-equity run requires auditable **`USD SBI TTBR CSV`** and **`US Stock/ETF Historical Prices CSV`** (`CY 2025` / `FY 2025–26`) in the Master Document Index so zero exchange rates or peak/closing share prices are guessed.
- **Schedule FSI, Schedule TR & Ready-to-File `Form 67` Generation:** Verifies foreign tax credit eligibility, calculates India–US DTAA relief (capping US dividend FTC at **25%** under **Article 10(2)(b)** even if expired W-8BEN caused 30% withholding), and **generates a complete ready-to-file `Form 67` worksheet / schedule card** (both in the browser verifier UI and the Task 1 Filing Dossier PDF) with exact India–US DTAA article, USD & INR income and tax withheld, Indian tax attributable, eligible FTC (`min(US tax withheld, 25% treaty cap, Indian tax attributable)`), supporting `Doc ID`s, and portal filing instructions.

### Lane 7 — High-Income Disclosures (Surcharge `> ₹50L`, `Schedule AL` `> ₹1 Cr`) & Taxes Paid
- **Surcharge (`Total Income > ₹50 Lakh`):** Full slab computation, marginal relief, **15% cap** on **all** `Sec 112` & `Sec 112A` LTCG (including US equities `> 24m`), `Sec 111A` STCG, and dividends — with **no 15% cap on foreign STCG (`≤ 24m`)** — and 25% cap under New Regime.
- **Computed Schedule AL (Assets & Liabilities):** Mandatory disclosure at cost as of `31 Mar 2026` when Total Income exceeds **`₹1 Crore`** (decoupled from the `₹50L` surcharge threshold per CBDT Notification No. 46/2026).
- **Taxes Paid & Verification (`TDS1`, `TDS2`, `TCS`, `IT`, `Form 26AS`, `AIS`/`TIS`):** Salary and non-salary TDS, refundable **TCS credits (`Schedule TCS`: 20% LRS `> ₹10L`, overseas tour packages, car `> ₹10L`)**, advance/self-assessment tax challans, `Form 26AS` + AIS/TIS cross-source discrepancy checks, and `Sec 234A/234B/234C` interest checks.

---

## 5. Explicit Out-of-Scope Hard-Stop Matrix

If any trigger below is detected—either from the user's Gate 0 answers or from uploaded documents (AIS/TIS, Form 16, broker statements, MFCentral, ITR-2 JSON)—the agent/verifier **must emit a hard stop**, state the exact reason in plain English, refuse to compute that item, and advise consulting a qualified Chartered Accountant (CA).

| Category | Hard-Stop Trigger | Required Agent Behavior |
|---|---|---|
| **Filer & Residency** | Age ≥ 60 (senior / super-senior citizen) | Stop at Gate 0; explain senior slabs/`80TTB` rules are out of scope; refer to CA. |
| **Filer & Residency** | NRI, RNOR, split-year residency, returning Indian, or anyone who ever moved abroad / earned foreign salary | Stop at Gate 0; explain residency/DTAA complexity requires professional review; refer to CA. |
| **Filer & Residency** | Business owner, freelancer, consultant, 44AD/44ADA/44AE, or ITR-3/ITR-4 filer | Stop at Gate 0; refer to CA. |
| **Filer & Residency** | Director of any Indian or foreign company, or partner in a partnership firm / LLP | Stop at Gate 0; mandatory disclosures & ITR form rules are out of scope; refer to CA. |
| **Filer & Residency** | HUF, trust, estate, deceased filer, or clubbing of spouse/minor income (`Sec 64`) | Stop at Gate 0; refer to CA. |
| **Filing Status** | Belated return u/s `139(4)` (closed `31 Dec 2026`), paid Jan–Mar 2027 revised return u/s `139(5)` (`Sec 234I` fee), ITR-U u/s `139(8A)`, defective return u/s `139(9)`, scrutiny/reassessment notice, or rectification | Stop at Gate 0; v1 intentionally covers only timely u/s `139(1)` or fee-free revised u/s `139(5)` on or before `31 Dec 2026`. |
| **House Property** | Any **`Schedule HP`** claim (rental / let-out property income or self-occupied home-loan interest u/s `24(b)`) | Stop; `Schedule HP` is deferred beyond v1. Only simple HRA (`10(13A)`) is supported; refer to CA. |
| **Deductions & Retirals** | `80DD`, `80DDB`, `80U`, `80EE`/`80EEA`/`80EEB`, `80GG`, `80QQB`, `80RRB`, Sec `89(1)` salary arrears relief (`Form 10E`), or complex **`Rule 3B`** accretion on employer retiral contributions `> ₹7.5L/yr` (`Sec 17(2)(vii)/(viia)`) | Stop calculation for those claims; flag Red and refer to CA. |
| **Indian Assets & Trading** | **Unlisted Indian shares, private startup ESOPs / unlisted ESOPs**, or sweat equity | Stop; unlisted valuation/Schedule disclosures are out of scope; refer to CA. |
| **Indian Assets & Trading** | **Share buybacks (`Sec 2(22)(f)` deemed dividend + `Sec 46A` capital loss)** for FY 2025–26 | Stop; broker Tax P&L exports commonly misclassify FY 2025–26 buybacks — refer to CA. |
| **Indian Assets & Trading** | **Sovereign Gold Bonds (SGBs), bonds/NCDs, debentures, REITs, or InvITs** | Stop; specialized interest/capital-gain/distribution rules are out of scope; refer to CA. |
| **Indian Assets & Trading** | **Physical gold or real estate** capital gains (land, property, jewellery, art); Sec `54`/`54F`/`54EC` exemptions | Stop; refer to CA. |
| **Indian Assets & Trading** | Intraday equity trading, Futures & Options (F&O), commodities, or forex trading | Stop; speculative/non-speculative business income triggers ITR-3; refer to CA. |
| **Indian Assets & Trading** | Crypto / Virtual Digital Assets (VDAs / `Schedule VDA`) | Stop; refer to CA. |
| **Indian Source Docs** | Raw Indian tradebooks / contract notes **without** a broker-generated Tax P&L report (or `MFCentral` / CAMS / KFintech statement) | Stop at Gate 1; v1 does not reconstruct FIFO lots from raw tradebooks — show download instructions for broker Tax P&L / `MFCentral`. |
| **Foreign Assets** | **Standalone foreign bank accounts** (`Schedule FA` **Table A1**) | Stop; only `Table A2` custodial accounts and `Table A3` US equity holdings on E\*TRADE / Schwab / Vested are supported; refer to CA. |
| **Foreign Assets** | **`401(k)` / `IRA` / Roth / foreign pensions**, foreign real estate, unlisted foreign shares, or foreign trusts/entities | Stop; refer to CA. |
| **Foreign Assets** | **Non-US stocks/ETFs** or **any non-US currency** (anything other than `USD`) | Stop; v1 supports US-listed equities/ETFs in `USD` only; refer to CA. |
| **Foreign Assets** | Foreign brokerages **other than `E*TRADE`, `Charles Schwab`, or `Vested`** | Stop; unsupported foreign brokerage format in v1; refer to CA. |
| **Special Income & Actions** | Agricultural income `> ₹5,000`, lottery/online gaming winnings (`115BB`/`115BBJ`), or exempt gift/inheritance disputes | Stop; refer to CA. |
| **Portal Actions** | Direct login, OTP handling, or filing/submission to the Income Tax Portal | Strictly forbidden; the user always reviews and submits manually on the official portal. |

---

## 6. Agent vs. Verifier Responsibility Boundary

| Capability | Free LLM Playbook (`playbook.md` / `SKILL.md`) | Private Browser Verifier Weblink |
|---|---|---|
| Gate 0 eligibility interview & CA referral | Yes | Yes (enforced programmatically) |
| Explaining "where to download" documents (Tax P&L, `MFCentral`, `E*TRADE`/`Schwab`/`Vested`, AIS, SOT CSVs) | Yes | Yes |
| Parsing raw Form 16, AIS/TIS JSON, ITR-2 JSON, Tax P&L, `MFCentral`, US broker exports | **No — strictly forbidden for privacy & accuracy** | **Yes (100% local in browser memory)** |
| PII redaction & leak checking | **No — must never receive raw PII** | **Yes (visual preview + automated checks)** |
| Tax math, slabs, HRA, `CFL`, surcharge, `Schedule AL`, `USD` SBI TTBR FX | **No — never trust LLM arithmetic alone** | **Yes (deterministic TypeScript engine)** |
| Cross-source discrepancy detection (`AIS`/`TIS` vs Form 16 vs Tax P&L vs `MFCentral`) | Explaining flagged deltas only (redacted) | **Yes (deterministic side-by-side audit)** |
| Ready-to-file **`Form 67`** worksheet generation | No | **Yes (in-app card + Dossier PDF)** |
| Plain-English explanation of Red/Yellow flags | Yes (from PII-stripped summary only) | Yes (structured badges & rule references) |
| Independent Agent B sanity check | Optional (from PII-stripped summary only) | Yes (built-in offline deterministic verifier) |
| Printable A4 Audit Report / Filing Dossier PDF | No | **Yes (native browser `@media print`)** |
| Tax planning, litigation defense, or legal advice | No — refer to CA | No — refer to CA |
