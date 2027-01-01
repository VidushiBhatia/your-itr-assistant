# Review Logs

This document tracks the structured three-stage review of **ITR Copilot** (`AY 2026–27` / `FY 2025–26`):

1. **Stage 1 — Tax Rules & SOT Review (Closed — Entries 1–15 Resolved, Entry 16 Deferred to Phase 5/7):** Internet research on `AY 2026–27` Indian Income Tax law (Income-tax Act, 1961, Finance (No. 2) Act, 2024, Finance Act, 2025, Budget 2026 amendments, and CBDT ITR-2 Notification No. 46/2026) to identify statutory errors, loopholes, and underestimations in the Source-of-Truth (SOT) specs (`docs/SCOPE.md`, `docs/PLAN.md`, `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, `docs/ARCHITECTURE.md`, `docs/PRIVACY_SECURITY.md`, `public/rules/ay-2026-27.md`, `public/guides/where-to-download.md`, and `reference/manifest.json`).
2. **Stage 2 — Code Review Against SOT (Pending):** Audit the implementation in `packages/core/` and `apps/web/` against the established SOT.
3. **Stage 3 — User Persona & UX Review (Pending):** Evaluate workflows, cognitive load, and edge cases from the target filer's perspective.

## Stage 1 SOT Confidence Summary

| SOT Domain | Initial Confidence | Post-Resolution Confidence | Rationale |
|---|---|---|---|
| **Privacy, Security & Browser-Only Architecture** (`docs/PRIVACY_SECURITY.md`, `docs/ARCHITECTURE.md`) | **High (85–90%)** | **High (85–90%)** | Clean separation of local deterministic math vs PII-redacted LLM helper; CSP `connect-src 'none'`, leak scanner, and 4-gate design are solid. |
| **Gate 0 Eligibility & Hard-Stop Philosophy** (`docs/SCOPE.md`) | **Medium-High (75%)** | **Medium-High (~85%)** | Smart v1 boundaries now updated for the intentional `31 Dec 2026` fee-free `139(5)` boundary (vs Budget 2026 `31 Mar 2027` / `Sec 234I`), share buybacks (`Sec 2(22)(f)`), and `Rule 3B` / `17(2)(vii)`. |
| **Salaried Income, Regimes, Surcharge & `Schedule AL`** (`docs/TAX_RULES_SPEC.md`) | **Medium-Low (50%)** | **High (~85%)** | Decoupled `Schedule AL` (`> ₹1 Cr`) vs surcharge (`> ₹50L`), added `Sec 112` 15% surcharge cap, pinned `AY 2026–27` slabs/`87A` `₹12,70,588` cutoff, added `Schedule TCS`/`EI`/`Form 26AS`, `Rule 9D`/`17(2)(vii)`, `FY 2025–26` 4-metro HRA rule, `Sec 194-IB`, and granular Old Regime disclosures. |
| **Indian Capital Gains & Mutual Funds** (`docs/TAX_RULES_SPEC.md`) | **Medium-Low (50%)** | **High (~85%)** | Added `Sec 50AA` post-`1 Apr 2025` MF buckets, explicit `Sec 2(22)(f)` buyback hard stop, 5-bucket quarterly CG split (`Table F`), and `Schedule 112A` pre-/post-`31 Jan 2018` aggregation rule. |
| **US Equity, `Schedule FA` & `Form 67`** (`docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`) | **Low (35–40%)** | **High (~85%)** | Pinned 24-month holding period / no `₹1.25L` exemption, canonical `Rule 115(1)(c)` FX method, sell-to-cover & Jan–Mar cross-year vests, Table A2 cash/sweeps vs Table A3 lot-level TTBR dates, and `25%` DTAA cap / W-8BEN warning. |
| **Task 2 Audit & Official Schema Readiness** (`docs/SCOPE.md`, `reference/manifest.json`) | **Low (30%)** | **Low (30% — Deferred, Entry 16)** | Task 2 input formats remain TBD (Phase 7) and all 3 official SOT reference datasets remain `pending_verified_download` (Phase 5). |

---

# Stage 1 — Tax Rules & SOT Review (`AY 2026–27` / `FY 2025–26`)

## Entry 1 - Schedule AL Threshold Outdated (`₹50 Lakh` vs `₹1 Crore`)
Priority: High
Area of Concern: High-Income Disclosures (`docs/SCOPE.md`, `docs/PLAN.md`, `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, `public/rules/ay-2026-27.md`, `public/playbook.md`)
Feedback: The specs trigger mandatory `Schedule AL` (Assets & Liabilities) whenever Total Income exceeds `₹50 Lakh`. CBDT raised the mandatory `Schedule AL` threshold to **`₹1 Crore`** starting `AY 2025–26` and retained it for `AY 2026–27` (confirmed via Notification No. 46/2026). **Surcharge** still triggers at `> ₹50 Lakh`, so the two thresholds are now decoupled. Leaving this at `₹50 Lakh` forces unnecessary disclosures on `₹50L–₹1Cr` filers and generates false **Red** errors in Task 2 audits.
Recommended Actions: Decouple Surcharge (`> ₹50 Lakh`) from `Schedule AL` (`> ₹1 Crore`) across `docs/SCOPE.md`, `docs/PLAN.md`, `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, `public/rules/ay-2026-27.md`, `public/playbook.md`, and `public/guides/faq.md`.
Feedback validity: valid
Resolution Status: Resolved
Notes: Updated `schedule_al_threshold_inr` to `10000000` (`₹1 Cr`) in `constants.ts` (keeping surcharge at `₹50L`), updated `gate1.ts`, `gate2.ts`, `agentA.ts`, `Phase4TaxEngine.tsx`, all SOT docs (`SCOPE`, `PLAN`, `TAX_RULES_SPEC`, `PDF_SPECS`), `public/rules/ay-2026-27.md`, `public/playbook.md`, `public/guides/faq.md`, and unit tests.

## Entry 2 - Surcharge 15% Cap Omits `Sec 112` LTCG (US Stocks / RSUs)
Priority: High
Area of Concern: Surcharge Calculation (`docs/SCOPE.md`, `docs/TAX_RULES_SPEC.md`)
Feedback: The specs state the 15% surcharge cap applies only to listed equity `STCG`/`LTCG` and dividends. Under Finance Act, 2022, the 15% surcharge cap applies to **all LTCG (`Sec 112` and `Sec 112A`)**, which includes **US-listed shares/RSUs held `> 24 months`** (`Sec 112` @ 12.5%). Conversely, **STCG on US shares (`≤ 24 months`)** is taxed at slab rates with **no 15% surcharge cap** (up to 25% under New Regime / 37% under Old Regime). High-income (`> ₹2 Cr`) filers selling long-term US RSUs/stocks would receive incorrect surcharge math.
Recommended Actions: Update surcharge cap rules in `docs/SCOPE.md` and `docs/TAX_RULES_SPEC.md` to explicitly include `Sec 112` LTCG (including foreign equities `> 24m`) in the 15% cap and exclude foreign STCG (`≤ 24m`) from the cap.
Feedback validity: valid
Resolution Status: Resolved
Notes: Updated `docs/SCOPE.md`, `docs/TAX_RULES_SPEC.md`, `docs/PLAN.md`, `public/rules/ay-2026-27.md`, `public/guides/faq.md`, and `Phase4TaxEngine.tsx` to specify the 15% surcharge cap covers all `Sec 112` & `112A` LTCG (incl. US equities `> 24m`), `111A` STCG, and dividends, excluding foreign STCG (`≤ 24m`). Added a unit test verifying `Sec 112` LTCG is capped at 15% while foreign/debt STCG scales to 25% (New) / 37% (Old).

## Entry 3 - Revised Return u/s `139(5)` Deadline & `Sec 234-I` Fee
Priority: High
Area of Concern: Filing Window & Gate 0 (`docs/SCOPE.md`, `docs/PLAN.md`, `docs/TAX_RULES_SPEC.md`, `public/playbook.md`)
Feedback: All docs hard-stop revised returns u/s `139(5)` after `31 Dec 2026`. Union Budget 2026 extended the `Sec 139(5)` revised return deadline for `AY 2026–27` to **`31 March 2027`** (or completion of assessment, whichever is earlier), introducing a tiered fee u/s **`234-I`** (`₹1,000` if total income `≤ ₹5L`; `₹5,000` if `> ₹5L`) for revisions filed between `1 Jan 2027` and `31 Mar 2027` (revisions on or before `31 Dec 2026` remain fee-free). Belated returns u/s `139(4)` still closed on `31 Dec 2026`.
Recommended Actions: Decide whether to extend Gate 0 support to `31 Mar 2027` (with automatic `Sec 234-I` fee calculation/warning for Jan–Mar 2027 revisions) or explicitly document `31 Dec 2026` as an intentional product boundary rather than a statutory deadline.
Feedback validity: valid
Resolution Status: Resolved
Notes: Kept `31 Dec 2026` as v1's intentional fee-free `139(5)` boundary and documented the Budget 2026 statutory extension to `31 Mar 2027` (with `Sec 234I` fee `₹1,000`/`₹5,000` → refer to CA) across `constants.ts`, `gate0.ts`, `docs/SCOPE.md`, `docs/PLAN.md`, `docs/TAX_RULES_SPEC.md`, `public/rules/ay-2026-27.md`, and `public/playbook.md`.

## Entry 4 - US-Listed Equity Holding Period (`24 Months`) & No `₹1.25L` Exemption Unspecified
Priority: High
Area of Concern: US Capital Gains (`docs/TAX_RULES_SPEC.md`, `public/rules/ay-2026-27.md`)
Feedback: Neither document pins the holding-period threshold, tax rates, or exemption rules for US-listed shares/ETFs/RSUs. Because foreign-exchange-listed shares are not traded on a recognized Indian stock exchange and do not pay STT, Indian law treats them as unlisted securities (`Sec 2(42A)` / `Sec 112`): **`> 24 months`** = LTCG @ **12.5%** (no indexation, **NO `₹1.25 Lakh` annual exemption**); **`≤ 24 months`** = STCG @ applicable **slab rate**. Leaving this unpinned creates a high risk of Phase 4/5 misapplying Indian `12m` / `111A` / `112A` rules to US stocks.
Recommended Actions: Explicitly pin the `24-month` holding period, `12.5%` LTCG (`Sec 112`, no indexation, no `₹1.25L` exemption), and slab-rate STCG rules for US-listed equities in `docs/TAX_RULES_SPEC.md` and `public/rules/ay-2026-27.md` before Phase 4/5 implementation.
Feedback validity: valid
Resolution Status: Resolved
Notes: Pinned the `24-month` holding period, `12.5%` `Sec 112` LTCG (no indexation, no `₹1.25L` exemption), and slab-rate STCG rules for US-listed equities in `docs/SCOPE.md`, `docs/PLAN.md`, `docs/TAX_RULES_SPEC.md`, and `public/rules/ay-2026-27.md` ahead of Phase 5 implementation.

## Entry 5 - Missing `Schedule TCS` (LRS 20% TCS, Travel, Car) and `Form 26AS`
Priority: High
Area of Concern: Taxes Paid & Gate 1 Intake (`docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, `public/guides/where-to-download.md`)
Feedback: `Schedule TCS` is absent from canonical schedules and PDF specs. Salaried filers who fund **Vested** or **Charles Schwab** via LRS remittances (above the `₹10 Lakh` `FY 2025–26` threshold), buy overseas tour packages, or purchase cars `> ₹10 Lakh` accumulate refundable TCS credits (often 20%). In addition, `Form 26AS` is missing from Gate 1 intake; CPC reconciles TDS/TCS credits, challans (BSR code, date, serial number), and TDS section codes (`192`, `194A`, `194`, etc.) against `Form 26AS`, not just `AIS`/`TIS`.
Recommended Actions: Add `Schedule TCS` to `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, and canonical models, and add `Form 26AS` to Gate 1 intake (`public/guides/where-to-download.md`) and cross-source reconciliation checks (including TDS section-code validation).
Feedback validity: valid
Resolution Status: Resolved
Notes: Added `tcs_paid_inr`/`tcs_inr` in `agentA.ts` (included in `total_taxes_paid_inr` & `234B/C` offset), `SCHEDULE_TCS` in `gate2.ts`, `FORM_26AS` optional category/classifier/guide in `gate1.ts`, TCS input & display in `Phase4TaxEngine.tsx`, and updated `docs/SCOPE.md`, `docs/PLAN.md`, `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, `public/rules/ay-2026-27.md`, and `public/guides/where-to-download.md`. (Full Form 26AS parser deferred to follow-up phase.)

## Entry 6 - Rule 115 FX Conversion Ambiguity for Foreign Capital Gains Cost of Acquisition
Priority: High
Area of Concern: US Capital Gains & FX (`docs/TAX_RULES_SPEC.md`)
Feedback: For foreign capital gains, strict **Rule 115(1)(c)** converts the net USD gain using SBI TTBR on the **last day of the month immediately preceding the month of transfer** (ignoring USD/INR movement between vest and sale). However, many Indian CAs use the Form 16 vest-date INR value as the cost of acquisition and preceding-month-end TTBR only for sale proceeds (capturing FX gain/loss). The current SOT does not pick one canonical method, meaning `Agent A`, `Agent B`, and Task 2 audits could disagree on valid filings.
Recommended Actions: Explicitly select and document one canonical deterministic FX methodology in `docs/TAX_RULES_SPEC.md` (with statutory citation), and optionally surface the alternative method as a Yellow advisory note during Task 2 audits.
Feedback validity: valid
Resolution Status: Resolved
Notes: Selected strict `Rule 115(1)(c)` preceding-month-end SBI TTBR on net USD capital gain as the canonical deterministic method in `docs/TAX_RULES_SPEC.md`, with a Yellow advisory note for Task 2 audits when a draft return uses vest-date INR cost basis. (Implementation lands in Phase 5 / Phase 7.)

## Entry 7 - Underestimated `Schedule FA` Table A2 (Brokerage Cash/Sweeps) vs Table A3 (Per-Lot Peak & Cross-Year Vests)
Priority: High
Area of Concern: US Equity & `Schedule FA` (`docs/SCOPE.md`, `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`)
Feedback: `E*TRADE`, `Charles Schwab`, and `Vested` brokerage accounts routinely hold USD cash or money-market sweeps (from dividends, fractional shares, or unsettled sale proceeds). Several critical rules are missing from the specs:
- How USD cash/sweep balances and sweep interest are reported in **Table A2** vs equity holdings in **Table A3** without double counting (and how to derive the `CY 2025` peak cash balance).
- Exact **per-lot SBI TTBR dates** for Table A3 columns (acquisition-date TTBR for initial value, peak-date TTBR for peak value, `31 Dec 2025` TTBR for closing value, and transaction-date TTBR for gross proceeds/dividends).
- **RSU sell-to-cover trades:** Automatic broker sales to cover vest TDS generate real STCG/STCL events (FMV vs execution price minus SEC/brokerage fees) that must appear in both `Schedule CG` and `Schedule FA`.
- **Cross-year vesting mismatch:** RSUs vested in **Jan–Mar 2026** appear in `FY 2025–26` Form 16 (`Sec 17(2)`) but are **excluded from `CY 2025` `Schedule FA`**; RSUs vested in **Jan–Mar 2025** were taxed in `FY 2024–25` Form 16 but **must be included in `CY 2025` `Schedule FA`**.
Recommended Actions: Add explicit Table A2 vs Table A3 boundaries, per-lot TTBR date mappings, sell-to-cover handling, and Jan–Mar cross-year vesting rules to `docs/TAX_RULES_SPEC.md` and `docs/PDF_SPECS.md` before Phase 5.
Feedback validity: valid
Resolution Status: Resolved
Notes: Documented Table A2 cash/sweeps vs Table A3 equity lots, per-lot SBI TTBR date mappings, RSU sell-to-cover STCG/STCL events, and Jan–Mar cross-year vesting rules in `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, and `public/rules/ay-2026-27.md` ahead of Phase 5.

## Entry 8 - W-8BEN Expiry (30% Withholding) vs India–US DTAA `25%` Cap on `Form 67`
Priority: High
Area of Concern: Foreign Tax Credit / `Form 67` (`docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`)
Feedback: The specs define eligible FTC solely as *"lower of US tax paid or Indian tax attributable"*. If a filer's **W-8BEN** expired, US brokers withhold **30%** on dividends (and **24%** backup withholding on sales), whereas **India–US DTAA Article 10(2)(b)** caps allowable FTC on US dividends in India at **25%** (the max treaty rate), not 30%. Separately, under amended **`Rule 128(9)`**, `Form 67` can legally be filed up to the end of the Assessment Year (`31 Mar 2027`), though filing *before* ITR-2 remains best practice to avoid CPC `143(1)` disallowance.
Recommended Actions: Add the **25% treaty rate cap** to the `Form 67` FTC calculation (`min(US tax withheld, treaty cap @ 25%, Indian tax attributable)`), emit a W-8BEN expiry warning when withholding exceeds 25%, and document both the legal `Rule 128(9)` deadline and the practical pre-ITR filing recommendation.
Feedback validity: valid
Resolution Status: Resolved
Notes: Added the 25% India–US DTAA `Article 10(2)(b)` cap (`min(US tax withheld, 25% treaty cap, Indian tax attributable)`), W-8BEN expiry warning, legal `Rule 128(9)` `31 Mar 2027` deadline, and pre-ITR filing recommendation to `docs/SCOPE.md`, `docs/PLAN.md`, `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, and `public/rules/ay-2026-27.md`. (Worksheet generator lands in Phase 5.)

## Entry 9 - Missing Share Buybacks (`Sec 2(22)(f)` Deemed Dividend + `Sec 46A` Capital Loss)
Priority: High
Area of Concern: Indian Equities & Other Sources (`docs/SCOPE.md`, `docs/TAX_RULES_SPEC.md`)
Feedback: For all of `FY 2025–26` (transfers between `1 Oct 2024` and `31 Mar 2026`), share buyback proceeds under Finance (No. 2) Act, 2024 are taxed **100% as Deemed Dividend** under `Sec 2(22)(f)` in `Schedule OS` (with 10% TDS u/s `194` if `> ₹10,000`), while the **entire cost of acquisition** becomes a Capital Loss under `Sec 46A` in `Schedule CG` (`AY 2026–27` ITR-2 includes a dedicated buyback capital-loss field). Indian broker Tax P&L exports often misclassify buybacks.
Recommended Actions: Make an explicit scope decision: either support `Sec 2(22)(f)` / `Sec 46A` buyback reporting (with a cross-source check against `AIS` / TDS u/s `194`) or add share buybacks as an explicit Gate 0/1 hard stop referring to a CA.
Feedback validity: valid
Resolution Status: Resolved
Notes: Excluded FY 2025–26 share buybacks (`Sec 2(22)(f)` deemed dividend + `Sec 46A` capital loss) as an explicit hard stop across `gate0.ts` (Q10), `brokerTaxPnl.ts` (`buyback` regex → `HARD_STOP`), `docs/SCOPE.md`, `docs/PLAN.md`, `docs/TAX_RULES_SPEC.md`, `public/rules/ay-2026-27.md`, and `public/playbook.md`, with unit test coverage in `parsers.test.ts`.

## Entry 10 - Missing `Sec 50AA` Mutual Fund Redefinition (Effective `1 Apr 2025`)
Priority: Medium
Area of Concern: Indian Mutual Funds (`docs/TAX_RULES_SPEC.md`)
Feedback: Current specs treat Indian mutual funds coarsely as "equity-oriented and debt/other schemes". Effective `1 Apr 2025`, `Sec 50AA` narrowed from `≤ 35% domestic equity` to **`> 65% debt & money-market instruments`**. Consequently, **Gold MFs, International FoFs, and non-debt Hybrid MFs** moved *out* of `Sec 50AA` (now **12.5% LTCG** after **24 months** for unlisted units / **12 months** for listed ETFs), while **pure Debt MFs (`> 65% debt`)** acquired `≥ 1 Apr 2023` remain STCG at slab rate forever (and pre-`Apr 2023` debt MFs get 24-month `12.5%` LTCG).
Recommended Actions: Define all four MF tax buckets explicitly in `docs/TAX_RULES_SPEC.md` (Equity `>65%`, Pure Debt `>65%` post-`1 Apr 2023`, Pure Debt pre-`1 Apr 2023`, and Gold/International/Hybrid non-debt) and align `MFCentral` / CAMS / KFintech parsing rules accordingly.
Feedback validity: valid
Resolution Status: Resolved
Notes: Documented all four post-`1 Apr 2025` `Sec 50AA` MF tax buckets in `docs/TAX_RULES_SPEC.md` and `public/rules/ay-2026-27.md`, and added a test in `parsers.test.ts` confirming Gold/International non-debt MF LTCG routes to `debt_other_ltcg_inr` (`Sec 112`).

## Entry 11 - Missing 5-Bucket Quarterly Capital Gains Split (`Schedule CG` Table F) for `Sec 234C`
Priority: Medium
Area of Concern: Advance Tax & Capital Gains (`docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`)
Feedback: Specs mention quarterly breakup for dividends, but ITR-2 also requires a **5-bucket quarterly breakup** (`≤ 15 Jun`, `16 Jun–15 Sep`, `16 Sep–15 Dec`, `16 Dec–15 Mar`, `16 Mar–31 Mar`) for **both Indian and US capital gains** (`Schedule CG` Table F) so the `Sec 234C` proviso can waive interest before a capital gain occurred. Many broker Tax P&L exports only supply annual totals.
Recommended Actions: Document the 5-bucket CG requirement in `docs/TAX_RULES_SPEC.md` and `docs/PDF_SPECS.md`, and specify fallback behavior when a broker export lacks dates/quarterly buckets (e.g., Yellow warning + manual split UI).
Feedback validity: valid
Resolution Status: Resolved
Notes: Documented the 5-bucket `Schedule CG` Table F requirement and Yellow fallback in `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, and `public/rules/ay-2026-27.md`, and added an Agent A advisory reminding users to fill Table F on the portal whenever `sec_234c_risk` coincides with positive capital gains.

## Entry 12 - Missing High-Earner EPF `Rule 9D` (`> ₹2.5L`) & Employer Retiral Cap `Sec 17(2)(vii)/(viia)` (`> ₹7.5L`)
Priority: Medium
Area of Concern: High-Income Salary & Other Sources (`docs/SCOPE.md`, `docs/TAX_RULES_SPEC.md`)
Feedback: Salaried MNC employees earning `> ₹50 Lakh`—especially those using Corporate NPS `80CCD(2)` (`14%` New Regime / `10%` Old Regime)—frequently breach two thresholds omitted from the specs:
- **`Rule 9D`:** Interest on employee EPF/VPF contributions exceeding **`₹2.5 Lakh/yr`** is taxable under `Schedule OS` (rarely reflected in Form 16; found in EPFO passbook / `AIS`).
- **`Sec 17(2)(vii)` & `(viia)`:** Combined employer contributions to EPF + NPS (`80CCD(2)`) + Superannuation exceeding **`₹7.5 Lakh/yr`** are taxable perquisites, along with annual accretion/interest on the excess.
Recommended Actions: Add explicit `Rule 9D` and `Sec 17(2)(vii)/(viia)` prompts/checks to `docs/TAX_RULES_SPEC.md` (or explicitly exclude excess contributions/accretion with a clear Gate 0/1 warning and CA referral).
Feedback validity: valid
Resolution Status: Resolved
Notes: Added `Rule 9D` (`> ₹2.5L/yr` employee EPF/VPF) and `Sec 17(2)(vii)/(viia)` (`> ₹7.5L/yr` combined employer retiral) advisories in `agentA.ts`, excluded complex `Rule 3B` accretion in `docs/SCOPE.md` / `public/rules/ay-2026-27.md`, and documented checks in `docs/TAX_RULES_SPEC.md` with unit test coverage in `gate2_agentA.test.ts`.

## Entry 13 - Unpinned `AY 2026–27` Slabs, `Sec 87A` Marginal Relief & Special-Rate CG Interaction
Priority: Medium
Area of Concern: Regime Comparison & Tax Math (`docs/TAX_RULES_SPEC.md`, `public/rules/ay-2026-27.md`)
Feedback: `docs/TAX_RULES_SPEC.md` references the default New Regime (`₹75,000` standard deduction) and `Sec 87A` exclusion on special-rate CG, but does not pin the exact numeric tables needed for Phase 4 implementation:
- Budget 2025 New Regime slabs (`0–4L: 0%`, `4–8L: 5%`, `8–12L: 10%`, `12–16L: 15%`, `16–20L: 20%`, `20–24L: 25%`, `> 24L: 30%`).
- `Sec 87A` New Regime rebate: **`₹60,000`** up to `₹12L` taxable normal income (`₹12.75L` gross salary after `₹75,000` standard deduction), with marginal relief between `₹12L` and `~₹12.75L`.
- Old Regime `87A` rebate: `₹12,500` up to `₹5L` taxable income.
- Corporate NPS `80CCD(2)` caps: **`14%`** (New Regime) vs **`10%`** (Old Regime, private sector) of Basic + DA.
- Exact interaction when normal income plus special-rate CG (`111A`/`112A`/`112`) crosses `₹12L` (special-rate CG counts toward the threshold check and receives zero `87A` rebate).
Recommended Actions: Pin all numeric slab tables, rebate caps, `80CCD(2)` percentages, and worked marginal-relief edge cases directly in `docs/TAX_RULES_SPEC.md` (citing Finance Act, 2025).
Feedback validity: partially valid (Note: The SOT docs still lack pinned numeric tables and the Finance Act 2025 total-income ₹12L threshold check—which also needs a fix in Phase 4 calculators.ts—however, slabs and 80CCD(2) caps are already implemented in Phase 4 constants.ts, and the exact New Regime Sec 87A marginal-relief cutoff is ₹12,70,588 taxable income rather than ~₹12.75L.)
Resolution Status: Resolved
Notes: Fixed `calculators.ts` to test **total taxable income (`ti <= 1200000`)** per Finance Act, 2025 while restricting New Regime `Sec 87A` rebate/marginal relief strictly to `normalSlabTax`. Pinned exact slabs, rebate caps, `₹12,70,588` cutoff, and `80CCD(2)` `14%`/`10%` caps in `docs/TAX_RULES_SPEC.md`, `public/rules/ay-2026-27.md`, and `public/guides/faq.md`, with new tests covering both `TI = ₹11.5L` and `TI = ₹13L`.

## Entry 14 - Granular Old Regime Disclosures, `FY 2025–26` HRA Metro Rule & `Sec 194-IB` Rent TDS
Priority: Medium
Area of Concern: Old Regime & HRA (`docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`)
Feedback: Several practical Old Regime details are missing or ambiguous:
- **Metro city trap:** For `FY 2025–26` (`AY 2026–27`), **Bengaluru, Hyderabad, Pune, and Ahmedabad remain 40% non-metro** (only Delhi, Mumbai, Kolkata, and Chennai are 50%; the expanded 8-city rule applies only from `FY 2026–27` onward).
- **`Sec 194-IB` rent TDS alert:** Tenants paying monthly rent **`> ₹50,000`** must deduct **2% TDS** via Form `26QC` and issue Form `16C` (reduced from 5% to 2% in Oct 2024).
- **Mandatory granular fields (`AY 2026–27` ITR-2):** Landlord Name, Address, PAN (if rent `> ₹1L/yr`), and tenancy period for HRA; specific policy/account numbers for `80C` and `80D`; donee PAN, **ARN**, and `₹2,000` cash cap for `80G`; and 7th-proviso `139(1)` high-value flags (foreign travel `> ₹2L`, electricity `> ₹1L`, current account deposits `> ₹1Cr`).
Recommended Actions: Pin the 4-city metro rule for `FY 2025–26`, add a non-blocking `Sec 194-IB` compliance alert when monthly rent `> ₹50,000`, and expand Old Regime input/PDF specs to include required granular fields (`PAN`, `ARN`, policy numbers, tenancy period).
Feedback validity: partially valid (Note: The FY 2025–26 4-city metro rule, Sec 194-IB 2% rent TDS alert, and CBDT utility granular fields are real SOT gaps, but 7th-proviso 139(1) high-value flags apply to both New and Old regimes—not Old Regime only—the 4-city metro rule is already reflected in Phase 4 UI, and capturing landlord/policy identifiers requires PII redaction coverage.)
Resolution Status: Resolved
Notes: Added `hra_194ib_annual_rent_threshold_inr: 600000` (`constants.ts`), `sec_194ib_rent_tds_alert` (`calculators.ts` + `agentA.ts` advisory), PII redaction keys (`landlordname`, `policynumber`, `insurername`, `doneepan`, `arn`, `form10bearn`) in `redactor.ts`, and documented the 4-city `FY 2025–26` metro rule, granular Old Regime fields, and 7th-proviso `139(1)` flags (both regimes) in `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, `public/rules/ay-2026-27.md`, and `public/guides/faq.md`.

## Entry 15 - Missing `Schedule EI` (Exempt Income), Job-Switch Components & `Schedule 112A` Aggregate vs ISIN Rule
Priority: Low
Area of Concern: Salaried Completeness & Indian CG (`docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`)
Feedback: Three smaller gaps affect completeness for everyday salaried filers:
- **`Schedule EI` (Exempt Income)** is omitted, even though most salaried filers have PPF interest, exempt EPF interest, agricultural income `≤ ₹5,000`, or exempt Gratuity (`10(10)`) / Leave Encashment (`10(10AA)`).
- **Job-switch nuances** beyond duplicate standard deduction are unaddressed: combined Professional Tax cap (`Sec 16(iii)`), non-deductible Notice-Pay Recovery (often netted on payslips), and taxable EPF withdrawals (`< 5 yrs` continuous service).
- **`Schedule 112A` reporting granularity:** Scrip/ISIN-wise rows are mandatory only for pre-`31 Jan 2018` grandfathered lots; post-`31 Jan 2018` lots can be aggregated.
Recommended Actions: Add `Schedule EI` to canonical schedule tables and PDF specs, document job-switch salary edge cases in `docs/TAX_RULES_SPEC.md`, and note the `Schedule 112A` pre-/post-`31 Jan 2018` aggregation rule so Phase 3/4 parsers do not over-reject valid broker summaries.
Feedback validity: valid
Resolution Status: Resolved
Notes: Added optional `SCHEDULE_EI` in `gate2.ts`, added `Sec 16(iii)` Professional Tax cap warning in `agentA.ts`, and documented `Schedule EI`, job-switch nuances (PT cap, non-deductible notice-pay recovery, `< 5 yr` EPF withdrawal), and `Schedule 112A` pre-/post-`31 Jan 2018` ISIN vs consolidated rule in `docs/TAX_RULES_SPEC.md`, `docs/PDF_SPECS.md`, `docs/PLAN.md`, and `public/rules/ay-2026-27.md`.

## Entry 16 - Unverified Official SOT Datasets (`reference/manifest.json`) & TBD Task 2 Inputs
Priority: High
Area of Concern: Reference Data & Verification Readiness (`reference/manifest.json`, `docs/SCOPE.md`, `docs/PLAN.md`)
Feedback: Although CBDT has notified the official `AY 2026–27` ITR-2 form/schema (Notification No. 46/2026), all three datasets in `reference/manifest.json` (`itr2_schema_ay_2026_27`, `sbi_ttbr_usd_cy2025_fy2025_26`, and `us_stock_prices_cy2025_fy2025_26`) remain `pending_verified_download`. In addition, Task 2 accepted input formats are still marked TBD in `docs/SCOPE.md`. Requiring end users to manually source exact-schema daily `USD SBI TTBR` and `US Stock Prices` CSVs also creates major operational/UX friction (to be reviewed further in Stage 3).
Recommended Actions: Download, verify, and checksum the official `AY 2026–27` ITR-2 JSON schema and `USD SBI TTBR` CSV into `reference/` (updating `reference/manifest.json`), finalize Task 2 accepted input formats before Phase 7, and evaluate bundling verified public reference CSVs directly in the static app build.
Feedback validity: partially valid (Note: All three datasets in reference/manifest.json are indeed pending_verified_download, Task 2 inputs are TBD, and bundling a verified USD SBI TTBR CSV is practical, but bundling a complete US Stock/ETF Historical Prices CSV for arbitrary user-held tickers in a static browser app is not feasible beyond a curated subset.)
Resolution Status: Deferred (Phase 5 / Phase 7)
Notes: External CBDT `AY 2026–27` ITR-2 JSON schema and verified `USD SBI TTBR` CSV downloads remain pending before production filing use (Phase 5); bundling an exhaustive arbitrary-ticker US Stock Prices CSV is not feasible in a static app; Task 2 accepted input formats will be finalized before Phase 7.

---

# Stage 2 — Code Review Against SOT (Pending)

*To be completed once Stage 1 SOT decisions are reviewed and locked.*

---

# Stage 3 — User Persona & UX Review (Pending)

*To be completed after Stage 2.*
