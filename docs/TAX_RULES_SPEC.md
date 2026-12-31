# Tax Rules Specification

## Assessment-Year Versioning

Tax rules are strictly isolated by assessment year under `packages/core/src/rules/ay_YYYY_YY/`.

- **Active v1 rule package:** `ay_2026_27` (`FY 2025–26: 1 Apr 2025 – 31 Mar 2026`).
- **Schedule FA reporting period:** `CY 2025` (`1 Jan 2025 – 31 Dec 2025`).
- **Foreign equity / currency scope:** US-listed stocks & ETFs in **`USD` only** across **`E*TRADE`**, **`Charles Schwab`**, and **`Vested`**.
- **Eligibility authority:** All Gate 0 hard stops and in-scope boundaries are governed by [SCOPE.md](SCOPE.md).

Every rule package must freeze and version:

- Filing window & return-type eligibility (`139(1)` / `139(5)` on or before `31 Dec 2026`)
- Old vs New tax regime slabs, standard deductions, and `Sec 87A` rebate thresholds
- Simple **HRA exemption u/s `10(13A)`** (Old Regime only)
- Corporate NPS `Sec 80CCD(2)` statutory limits under New vs Old Regime
- Listed equity / mutual fund capital-gains holding periods, rates, and `Sec 112A` exemption (strictly from broker-generated Tax P&L reports & `MFCentral` / CAMS / KFintech statements)
- Prior-year capital loss carry-forward & set-off rules (**`Schedule CFL`**, `CYLA`, `BFLA`)
- **`USD` SBI TTBR** selection dates per Income Tax Rule 115
- `Schedule FA` (**Table A2/A3 only**), `Schedule FSI`, `Schedule TR`, and **`Form 67` generation & FTC cap** rules
- Cross-source discrepancy tolerances (`AIS`/`TIS` vs Form 16 vs Broker Tax P&L vs `MFCentral` vs US broker statements)
- Surcharge slabs (`> ₹50 Lakh`), marginal relief, statutory rate caps, and `Schedule AL` asset thresholds
- Schedule-specific rounding rules (nearest `₹10` per `Sec 288A` / `288B` where applicable)

Every calculation output must record `rule_package_version`, `effective_date`, and statutory source citation (Finance Act 2025 / Income-tax Act, 1961 / Income-tax Rules, 1962 / CBDT schema version).

---

## Canonical Schedule Mapping

The canonical model maps income, deductions, assets, and taxes paid to ITR-2 schedules. **Applicability** and **value completeness** are tracked as separate states (a schedule may be required even if currently empty).

| Lane | ITR-2 Schedules / Forms |
|---|---|
| Salary, Job Switch, `80CCD(2)` & Simple HRA | `Schedule S`, `Schedule VI-A` |
| Savings/FD Interest & Indian/US Dividends | `Schedule OS` (with quarterly dividend breakup) |
| Indian Listed Equities & Mutual Funds | `Schedule CG`, `Schedule 112A`, `CYLA`, `BFLA`, **`Schedule CFL`** |
| US-Listed RSUs/ESPPs/ETFs (`E*TRADE`, `Schwab`, `Vested`) | `Schedule CG`, `Schedule FA` (Table A2/A3), `Schedule FSI`, `Schedule TR`, **`Form 67` (generated)** |
| High-Income Disclosures (`> ₹50 Lakh`) | `Part B-TTI` (Surcharge & Marginal Relief), `Schedule AL` |
| Taxes Paid & Cross-Source Reconciliation | `Schedule TDS1`, `Schedule TDS2`, `Schedule IT`, `AIS`/`TIS`, `MFCentral` |

---

## Frozen Rule Requirements & Edge Cases (`ay_2026_27`)

1. **Filing window & Old Regime election:**
   - Allow only timely original returns u/s `139(1)` or revised returns u/s `139(5)` filed on or before `31 Dec 2026`.
   - Warn/block switching from New to Old Regime on a revised return if the original return was not filed timely u/s `139(1)`.
2. **Old vs New Regime automatic comparison:**
   - Compute full tax liability (including surcharge, marginal relief, rebate, and 4% health & education cess) under **both** New Regime (`Sec 115BAC`, `₹75,000` standard deduction) and Old Regime (`₹50,000` standard deduction + in-scope exemptions/deductions).
   - Enforce `Sec 87A` rebate exclusion on special-rate capital gains income (`111A`, `112A`, `112`) and handle marginal relief properly.
3. **Simple HRA exemption (`Sec 10(13A)` — Old Regime only):**
   - Apply the statutory minimum of: (a) actual HRA received, (b) rent paid minus 10% of salary (`basic + DA`), and (c) 50% of salary (metro) / 40% (non-metro), with landlord PAN prompt when annual rent exceeds `₹1,00,000`.
   - Hard-stop any `Schedule HP` claim (rental/let-out property income or home-loan interest deduction u/s `24(b)`).
4. **Job switch / multiple employers reconciliation:**
   - Aggregate gross salary, perquisites, and exemptions across all Form 16s without double-counting the single annual standard deduction cap.
   - Reconcile combined employer TDS against consolidated slab tax and warn about potential balance tax due / `Sec 234B`/`234C` interest.
5. **Corporate NPS (`Sec 80CCD(2)`):**
   - Apply exact AY 2026–27 percentage limits separately for New Regime vs Old Regime against salary (basic + DA, where applicable).
6. **Indian listed capital gains — strictly broker Tax P&L + `MFCentral`:**
   - Consume **broker-generated Tax P&L reports** and **`MFCentral`** / CAMS / KFintech capital-gains statements as source of truth. **Do not reconstruct FIFO/lot matching from raw tradebooks or contract notes.**
   - Apply uniform post-July 2024 holding-period definitions and tax rates throughout FY 2025–26.
   - Verify `Sec 112A` grandfathering (`FMV as of 31 Jan 2018` where applicable) and single annual `₹1.25L` exemption cap.
   - Hard-stop unlisted shares / unlisted ESOPs, SGBs, bonds/NCDs, REITs/InvITs, physical gold, real estate, intraday, F&O, and VDAs.
7. **`Schedule CFL` (Prior-year loss carry-forward & set-off):**
   - Require a **timely-filed prior-year ITR JSON** before carrying forward capital losses (`STCL`/`LTCL`) into `CYLA`/`BFLA`/`CFL`.
   - Enforce `8`-year expiry limits, intra-head set-off ordering (`STCL` vs `STCG`/`LTCG`; `LTCL` vs `LTCG` only), and record exact remaining carry-forward per AY for `AY 2027–28`.
8. **Cross-source discrepancy rules (`AIS`/`TIS`, Form 16, Broker Tax P&L, `MFCentral`, US Brokers):**
   - Compare every reported stream across uploaded sources using defined rounding tolerances (e.g., `₹10` statutory rounding / minor dividend-timing tolerance):
     - `AIS`/`TIS` vs Form 16 (salary, `Sec 17(2)` perquisites, TDS)
     - `AIS`/`TIS` vs Broker Tax P&L vs `MFCentral` (missing folios/brokers, STCG/LTCG differences, duplicate SFT entries, dividend mismatches)
     - Form 16 `Sec 17(2)` RSU/ESPP FMV vs `E*TRADE` / `Charles Schwab` / `Vested` sale cost basis
   - Classify material deltas as **Red** (must fix before filing or missing source document) or **Yellow** (likely timing/reporting artifact or candidate for **AIS Feedback** on the Income Tax Portal).
9. **RSU/ESPP cost basis & double-taxation protection (`E*TRADE`, `Charles Schwab`, `Vested`):**
   - Match broker lot-level sales against Form 16 `Sec 17(2)` perquisite FMV at vest/exercise date. Flag any lot where broker cost basis equals `0` or discounted purchase price instead of taxed FMV.
10. **`USD → INR` SBI TTBR (`Rule 115`):**
    - Use verified checksummed **`USD`** SBI TTBR data in `reference/sbi_ttbr/` only. Follow Rule 115 date-selection conventions (e.g., last day of the preceding month for dividends/capital gains where mandated, and exact `CY 2025` dates for `Schedule FA` initial/peak/closing values).
    - Never fabricate or estimate a rate; hard-stop any non-`USD` currency.
11. **`Schedule FA` (`CY 2025`) — Table A2/A3 only:**
    - Enforce `1 Jan 2025 – 31 Dec 2025` strictly for `Schedule FA` (even when `Schedule CG`/`OS` use `1 Apr 2025 – 31 Mar 2026`).
    - Populate brokerage custodial accounts (**Table A2**) and US-listed equity holdings (**Table A3**) for `E*TRADE`, `Charles Schwab`, and `Vested`. Hard-stop standalone foreign bank accounts (**Table A1**), `401(k)`/`IRA`, and foreign real estate.
12. **`Form 67` generation, `Schedule FSI` & `Schedule TR`:**
    - Generate a ready-to-file **`Form 67`** worksheet with India–US DTAA details: country `United States`, income nature (e.g., US Dividend under Article 10), `USD` gross income, Rule 115 SBI TTBR rate & date, `INR` income, `USD` & `INR` US tax withheld (1042-S / broker proof), Indian effective tax attributable, and **eligible FTC = lower of US tax paid or Indian tax attributable**.
    - Verify `Form 67` filing timeline and require supporting withholding evidence (`Doc ID`) before claiming credit in `Schedule TR` / `Part B-TTI`.
13. **Surcharge (`> ₹50 Lakh`) & computed `Schedule AL`:**
    - Compute surcharge tiers (`10%`, `15%`, `25%`, and `37%` under Old Regime where applicable), **marginal relief**, **15% cap** on listed equity `STCG`/`LTCG` and dividends, and **25% overall cap** under New Regime.
    - When Total Income exceeds `₹50 Lakh`, auto-compute `Schedule AL` (assets & related liabilities at **cost** as of `31 Mar 2026`) from canonical inputs and prompt the user for any missing static items (cash in hand, jewellery, vehicles, immovable property at cost) so nothing is silently omitted.

---

## Rule Provenance

No tax formula, threshold, slab, or FX rate may exist in code without:
- A dated statutory source reference (Act section, Rule number, India–US DTAA Article, Finance Act 2025 citation, or CBDT notification)
- An effective date
- Verification against the official AY 2026–27 ITR-2 JSON schema stored with checksum metadata in `reference/itr_schemas/`
