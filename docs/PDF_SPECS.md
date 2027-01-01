# PDF Specifications

All reports are generated **100% locally in the user's browser** using fixed-A4 HTML/CSS `@media print` templates (**Print → Save as PDF**). No server-side renderer or native OS PDF library (`WeasyPrint`/`Pango`/`Cairo`/`GTK`) is required.

---

## Task 1: Tax Filing Dossier (`AY 2026–27`)

Required sections:

1. **Executive summary & Gate 0–3 sign-off dashboard** (eligibility pass, filing window `139(1)`/`139(5)` check, overall readiness)
2. **Old vs New Tax Regime comparison** (side-by-side tax, simple HRA `10(13A)`, `80CCD(2)`, surcharge, marginal relief, cess, and recommended regime with net savings)
3. **Filer profile, negative declarations & Master Document Index** (`DOC-001`, …)
4. **Legal scope, required schedules, form checklist (`Form 67`, etc.) & guardrails**
5. **Cross-source discrepancy matrix** (`AIS`/`TIS` vs Form 16 vs Broker Tax P&L vs `MFCentral` vs `E*TRADE`/`Schwab`/`Vested`, showing deltas, Red/Yellow severity, and AIS feedback actions)
6. **One filled Schedule Card per applicable schedule**, including:
   - `Schedule S` (single / multiple employers reconciled + simple HRA `10(13A)` + `Sec 194-IB` rent TDS check)
   - `Schedule OS` (interest + quarterly dividend breakup + US dividends)
   - `Schedule CG` (incl. **Table F 5-bucket quarterly CG split** for `Sec 234C`) & `Schedule 112A` (sourced strictly from broker Tax P&L & `MFCentral` / US broker statements; pre-/post-`31 Jan 2018` ISIN vs consolidated rule)
   - `CYLA`, `BFLA` & **`Schedule CFL`** (brought-forward & carried-forward capital losses with AY expiry)
   - `Schedule FA` (**CY 2025** Table A2 custodial cash/sweeps & Table A3 lot-level equities with per-lot TTBR dates for `E*TRADE`, `Charles Schwab`, `Vested`), `Schedule FSI`, `Schedule TR`
   - `Schedule VI-A` (regime-aware deductions + granular Old Regime identifiers: `80C`/`80D` policy numbers, `80G` PAN/ARN, HRA landlord details)
   - `Schedule EI` (optional exempt income: PPF/exempt EPF interest, agri `≤ ₹5,000`, gratuity/leave encashment)
   - `Schedule AL` (computed at cost as of `31 Mar 2026`, when Total Taxable Income **`> ₹1 Crore`**)
   - `Schedule TDS1`, `TDS2`, **`TCS`** (LRS/car/travel, reconciled vs `Form 26AS`), `IT`, and 7th-proviso `139(1)` high-value flags (both regimes)
7. **Ready-to-file `Form 67` card** (when US Foreign Tax Credit applies): country `United States`, India–US DTAA article (`Article 10(2)(b)`), income nature, `USD` & `INR` income, Rule 115 SBI TTBR date & rate, `USD` & `INR` US tax withheld, **25% treaty cap & W-8BEN expiry warning**, Indian tax attributable, eligible FTC (`min(US tax withheld, 25% treaty cap, Indian tax attributable)`), supporting `Doc ID`s, `Rule 128(9)` `31 Mar 2027` deadline note, and step-by-step pre-ITR e-Filing portal instructions
8. **`USD → INR` SBI TTBR exchange-rate audit log** (transaction date, Rule 115 SBI TTBR date, rate, INR conversion, and reference dataset checksum)
9. **Dual-agent verification & reconciliation log** (`Agent A` vs `Agent B` offline / optional free BYO-LLM vs `Agent C`)
10. **Filer verification & "Nothing Skipped" pre-submission checklist**

Each **Schedule Card** must display:

- Schedule name and exact ITR-2 portal field label/path
- Canonical source value
- Source `Doc ID` (and locator)
- `ay_2026_27` rule reference
- Deterministic calculation trace
- Filing Do / Don't guidance
- Final status badge

---

## Task 2: Red / Yellow / Green Audit (`AY 2026–27`)

Required sections:

1. **Input inventory & Assessment-Year summary** (`AY 2026–27`, filing type & `31 Dec 2026` deadline status)
2. **Gate 0–3 status dashboard** (including explicit out-of-scope / CA-referral triggers such as `Schedule HP`, foreign bank accounts, unlisted ESOPs, SGBs/NCDs, or non-`USD` assets)
3. **Old vs New Tax Regime verification** (flags suboptimal regime selection or invalid revised-return regime switch)
4. **Cross-source discrepancy summary** (`AIS`/`TIS` vs Form 16 vs Broker Tax P&L vs `MFCentral` vs `E*TRADE`/`Schwab`/`Vested`, with AIS feedback recommendations)
5. **Green findings** (exact or rounding-compatible match across source documents, `AIS`/`TIS`, and rules)
6. **Yellow findings** (ambiguous or judgment-based items requiring user confirmation)
7. **Red findings & hard-stop reasons** (math, schedule, regime, surcharge/`AL`, `Form 67`, `Schedule CFL`, RSU cost-basis, missing Tax P&L / `MFCentral`, out-of-scope, or tax-compliance errors)
8. **Field-by-field reconciliation table** (Draft ITR-2 JSON / Preview vs Agent A vs Agent B)
9. **`USD → INR` FX, source-document & rule-version trace**

---

## Shared Presentation Rules

- Fixed **A4** page layout (`@page { size: A4; }`) with clean page-break rules so schedule cards and tables never split awkwardly.
- Indian rupee formatting (`₹12,34,567`) where appropriate, with right-aligned numeric columns.
- Show `USD` amount, Rule 115 date, SBI TTBR rate, and reference checksum for every foreign-currency conversion.
- Footer / header metadata on every report: generation timestamp, app version, `ay_2026_27` rule-package version, reference checksum, and SHA-256 canonical data hash.
- High-contrast accessible status badges (**Red**, **Amber/Yellow**, **Green**, plus **Hard Stop / Refer to CA**).
- Zero external webfonts, images, or CDNs so printing works reliably offline.
