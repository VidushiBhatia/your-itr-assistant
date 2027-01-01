# Tax Rules Specification

## Assessment-Year Versioning

Tax rules are strictly isolated by assessment year under `packages/core/src/rules/ay_YYYY_YY/`.

- **Active v1 rule package:** `ay_2026_27` (`FY 2025–26: 1 Apr 2025 – 31 Mar 2026`).
- **Schedule FA reporting period:** `CY 2025` (`1 Jan 2025 – 31 Dec 2025`).
- **Foreign equity / currency scope:** US-listed stocks & ETFs in **`USD` only** across **`E*TRADE`**, **`Charles Schwab`**, and **`Vested`**.
- **Eligibility authority:** All Gate 0 hard stops and in-scope boundaries are governed by [SCOPE.md](SCOPE.md).

Every rule package must freeze and version:

- Filing window & return-type eligibility (timely `139(1)` or fee-free revised `139(5)` on or before `31 Dec 2026`; noting Budget 2026 statutory window to `31 Mar 2027` with `Sec 234I` fee)
- Old vs New tax regime slabs, standard deductions, and `Sec 87A` rebate thresholds (including Finance Act, 2025 total-income `₹12L` check)
- Simple **HRA exemption u/s `10(13A)`** (Old Regime only; `FY 2025–26` 4-city metro rule)
- Corporate NPS `Sec 80CCD(2)` statutory limits under New vs Old Regime (`14%` vs `10%`)
- Listed equity / mutual fund capital-gains holding periods, `Sec 50AA` post-`1 Apr 2025` buckets, rates, `Sec 112A` exemption, and 5-bucket quarterly CG split (`Table F`)
- Prior-year capital loss carry-forward & set-off rules (**`Schedule CFL`**, `CYLA`, `BFLA`)
- **`USD` SBI TTBR** selection dates per Income Tax Rule 115 (including canonical `Rule 115(1)(c)` CG conversion)
- `Schedule FA` (**Table A2 cash/sweeps & Table A3 equity lots**), `Schedule FSI`, `Schedule TR`, and **`Form 67` generation & FTC 25% DTAA cap** rules
- Cross-source discrepancy tolerances (`AIS`/`TIS`, `Form 26AS`, Form 16, Broker Tax P&L, `MFCentral`, US broker statements)
- Surcharge slabs (`> ₹50 Lakh`), marginal relief, `15%` cap on **all** `Sec 112`/`112A` LTCG + `111A` + dividends (not foreign STCG), and **`Schedule AL` (`> ₹1 Crore`)**
- Exempt income (`Schedule EI`) and schedule-specific rounding rules (nearest `₹10` per `Sec 288A` / `288B` where applicable)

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
| High-Income Disclosures | `Part B-TTI` (Surcharge `> ₹50L` & Marginal Relief), `Schedule AL` (`> ₹1 Crore`) |
| Exempt Income | `Schedule EI` (PPF/exempt EPF interest, agri income `≤ ₹5,000`, exempt gratuity/leave encashment) |
| Taxes Paid & Cross-Source Reconciliation | `Schedule TDS1`, `Schedule TDS2`, **`Schedule TCS`**, `Schedule IT`, **`Form 26AS`**, `AIS`/`TIS`, `MFCentral` |

---

## Frozen Rule Requirements & Edge Cases (`ay_2026_27`)

1. **Filing window & Old Regime election:**
   - v1 intentionally supports timely original returns u/s `139(1)` or **fee-free** revised returns u/s `139(5)` filed on or before `31 Dec 2026`. *(Union Budget 2026 extended the statutory `139(5)` window for `AY 2026–27` to `31 Mar 2027` with a `Sec 234I` fee: `₹1,000` if total income `≤ ₹5L`, `₹5,000` if `> ₹5L`. Jan–Mar 2027 paid revisions are referred to a CA in v1; belated `139(4)` closed `31 Dec 2026`.)*
   - Warn/block switching from New to Old Regime on a revised return if the original return was not filed timely u/s `139(1)`.
2. **Pinned `AY 2026–27` Slabs, Old vs New Comparison & `Sec 87A` Marginal Relief (`Finance Act, 2025`):**
   - **New Regime (`Sec 115BAC(1A)`, `₹75,000` std deduction):** `0–4L: 0%` · `4–8L: 5%` · `8–12L: 10%` · `12–16L: 15%` · `16–20L: 20%` · `20–24L: 25%` · `> 24L: 30%`.
   - **Old Regime (Age `< 60`, `₹50,000` std deduction):** `0–2.5L: 0%` · `2.5–5L: 5%` · `5–10L: 20%` · `> 10L: 30%`.
   - **`Sec 87A` New Regime:** Max **`₹60,000`** rebate when **total taxable income (including special-rate CG)** is `≤ ₹12,00,000` (`₹12,75,000` gross salary if no special-rate CG). Marginal relief applies above `₹12L` up to the exact cutoff of **`₹12,70,588`** taxable income. **Special-rate CG (`111A`, `112`, `112A`) counts toward the `₹12L` threshold check and receives zero `87A` rebate** (rebate/marginal relief applies strictly to normal slab tax).
   - **`Sec 87A` Old Regime:** Max **`₹12,500`** rebate when total taxable income `≤ ₹5,00,000` (`Sec 112A(6)` excludes `112A` tax from rebate).
   - Also capture **7th-proviso `Sec 139(1)`** high-value return-filing flags (foreign travel `> ₹2L`, electricity `> ₹1L`, current-account deposits `> ₹1Cr`) for **both** New and Old regimes.
3. **Simple HRA exemption (`Sec 10(13A)` — Old Regime only), 4-City Metro Rule & `Sec 194-IB`:**
   - Apply the statutory minimum of: (a) actual HRA received, (b) rent paid minus 10% of salary (`basic + DA`), and (c) **50%** of salary (**4 metros only for `FY 2025–26`: Delhi, Mumbai, Kolkata, Chennai**) / **40%** non-metro (**Bengaluru, Hyderabad, Pune, and Ahmedabad remain 40% in `FY 2025–26`**).
   - Prompt for landlord **Name, Address, PAN** (when annual rent `> ₹1,00,000`), and tenancy period; emit a non-blocking **`Sec 194-IB` 2% rent TDS alert** (`Form 26QC` / `Form 16C`) when monthly rent exceeds **`₹50,000`** (`₹6,00,000/yr`).
   - Record granular Old Regime utility disclosures when applicable: `80C` policy/account numbers, `80D` insurer & policy numbers, and `80G` donee PAN / **ARN** (`Form 10BE`, `₹2,000` cash cap).
   - Hard-stop any `Schedule HP` claim (rental/let-out property income or home-loan interest deduction u/s `24(b)`).
4. **Job switch / multiple employers reconciliation & `Schedule EI`:**
   - Aggregate gross salary, perquisites, and exemptions across all Form 16s without double-counting the single annual standard deduction cap.
   - Check combined Professional Tax cap (`Sec 16(iii)`), note that Notice-Pay Recovery is non-deductible, and flag taxable EPF withdrawals (`< 5 yrs` continuous service).
   - Track optional **`Schedule EI`** (exempt PPF/EPF interest, agricultural income `≤ ₹5,000`, exempt gratuity `10(10)` / leave encashment `10(10AA)`).
   - Reconcile combined employer TDS against consolidated slab tax and warn about potential balance tax due / `Sec 234B`/`234C` interest.
5. **Corporate NPS (`Sec 80CCD(2)`) & High-Earner Retiral Caps (`Rule 9D` / `Sec 17(2)(vii)`):**
   - Private-sector limits against `Basic + DA`: **`14%`** under New Regime vs **`10%`** under Old Regime.
   - For high earners (`> ₹50L`), surface reminders for **`Rule 9D`** (taxable interest on employee EPF/VPF contributions `> ₹2.5L/yr` in `Schedule OS`) and **`Sec 17(2)(vii)/(viia)`** (combined employer EPF + NPS + Superannuation `> ₹7.5L/yr`; refer to a CA if `Rule 3B` accretion applies).
6. **Indian listed capital gains, `Sec 50AA` MF buckets, Buybacks & Quarterly Split (`Table F`):**
   - Consume **broker-generated Tax P&L reports** and **`MFCentral`** / CAMS / KFintech capital-gains statements as source of truth. **Do not reconstruct FIFO/lot matching from raw tradebooks or contract notes.**
   - **Share buybacks (`Sec 2(22)(f)` / `Sec 46A`):** For FY 2025–26 (`1 Oct 2024 – 31 Mar 2026`), buybacks are deemed dividend in `Schedule OS` (`10%` TDS u/s `194` if `> ₹10,000`) with cost as capital loss. **Hard-stopped in v1** (refer to CA).
   - **`Sec 50AA` Mutual Fund buckets (effective `1 Apr 2025`):** (a) Equity-oriented (`> 65%` domestic equity): `12m` `111A` 20% / `112A` 12.5% (`₹1.25L` exemption); (b) Pure Debt (`> 65%` debt & money market) acquired `≥ 1 Apr 2023`: always STCG at slab rate; (c) Pure Debt acquired `< 1 Apr 2023`: `24m` `12.5%` LTCG (`Sec 112`); (d) Gold / International / non-debt Hybrid MFs: **moved out of `Sec 50AA`**, `12.5%` LTCG (`Sec 112`, no `₹1.25L` exemption) after `24m` (unlisted MF/FoF) or `12m` (listed ETF).
   - **US-listed equity (`USD`):** Treated as unlisted securities (`Sec 2(42A)` / `Sec 112`) — **`> 24 months`** = LTCG @ **`12.5%`** (no indexation, **no `₹1.25L` exemption**); **`≤ 24 months`** = STCG @ **slab rate**.
   - **`Schedule 112A` granularity:** Scrip/ISIN-wise rows are mandatory **only** for pre-`31 Jan 2018` grandfathered lots; post-`31 Jan 2018` lots may be consolidated.
   - **`Schedule CG` Table F:** Track **5-bucket quarterly breakup** (`≤ 15 Jun`, `16 Jun–15 Sep`, `16 Sep–15 Dec`, `16 Dec–15 Mar`, `16 Mar–31 Mar`) for both Indian and US CG for `Sec 234C` waiver; emit Yellow warning + manual split fallback when broker exports omit dates.
   - Hard-stop unlisted shares / unlisted ESOPs, share buybacks, SGBs, bonds/NCDs, REITs/InvITs, physical gold, real estate, intraday, F&O, and VDAs.
7. **`Schedule CFL` (Prior-year loss carry-forward & set-off):**
   - Require a **timely-filed prior-year ITR JSON** before carrying forward capital losses (`STCL`/`LTCL`) into `CYLA`/`BFLA`/`CFL`.
   - Enforce `8`-year expiry limits, intra-head set-off ordering (`STCL` vs `STCG`/`LTCG`; `LTCL` vs `LTCG` only), and record exact remaining carry-forward per AY for `AY 2027–28`.
8. **Cross-source discrepancy rules (`AIS`/`TIS`, `Form 26AS`, Form 16, Broker Tax P&L, `MFCentral`, US Brokers):**
   - Compare every reported stream across uploaded sources using defined rounding tolerances (e.g., `₹10` statutory rounding / minor dividend-timing tolerance):
     - `AIS`/`TIS` & **`Form 26AS`** vs Form 16 (salary, `Sec 17(2)` perquisites, TDS section codes `192`/`194`/`194A`, `TCS` credits, challans)
     - `AIS`/`TIS` vs Broker Tax P&L vs `MFCentral` (missing folios/brokers, STCG/LTCG differences, duplicate SFT entries, dividend mismatches, buyback alerts)
     - Form 16 `Sec 17(2)` RSU/ESPP FMV vs `E*TRADE` / `Charles Schwab` / `Vested` sale cost basis
   - Classify material deltas as **Red** (must fix before filing or missing source document) or **Yellow** (likely timing/reporting artifact or candidate for **AIS Feedback** on the Income Tax Portal).
9. **RSU/ESPP cost basis, sell-to-cover & cross-year vests (`E*TRADE`, `Charles Schwab`, `Vested`):**
   - Match broker lot-level sales against Form 16 `Sec 17(2)` perquisite FMV at vest/exercise date. Flag any lot where broker cost basis equals `0` or discounted purchase price instead of taxed FMV.
   - **Sell-to-cover trades:** Automatic broker sales to satisfy vest TDS are taxable STCG/STCL events (FMV vs execution price net of SEC/brokerage fees) in both `Schedule CG` and `Schedule FA`.
   - **Cross-year vesting mismatch:** RSUs vested **Jan–Mar 2026** appear in `FY 2025–26` Form 16 (`Sec 17(2)`) but are **excluded from `CY 2025` `Schedule FA`**; RSUs vested **Jan–Mar 2025** were taxed in `FY 2024–25` Form 16 but **must be included in `CY 2025` `Schedule FA`**.
10. **`USD → INR` SBI TTBR (`Rule 115`) & Canonical Foreign CG FX Method:**
    - Use verified checksummed **`USD`** SBI TTBR data in `reference/sbi_ttbr/` only.
    - **Canonical foreign CG FX method (`Rule 115(1)(c)`):** Convert net `USD` capital gain using SBI TTBR on the **last day of the month immediately preceding the month of transfer**. *(In Task 2 audits, surface a **Yellow** advisory—not Red—if a draft return instead uses Form 16 vest-date INR cost basis and preceding-month-end TTBR on sale proceeds.)*
    - For dividends, use preceding-month-end SBI TTBR per `Rule 115(1)(a)`. Never fabricate or estimate a rate; hard-stop any non-`USD` currency.
11. **`Schedule FA` (`CY 2025`) — Table A2 (Cash/Sweeps) & Table A3 (Equity Lots):**
    - Enforce `1 Jan 2025 – 31 Dec 2025` strictly for `Schedule FA` (even when `Schedule CG`/`OS` use `1 Apr 2025 – 31 Mar 2026`).
    - **Table A2 (Custodial Account):** Report `E*TRADE`, `Charles Schwab`, and `Vested` brokerage custodial accounts including **USD cash / money-market sweep** peak & closing balances and sweep interest (without double-counting Table A3 shares).
    - **Table A3 (Equity Lots) per-lot TTBR dates:** Initial value = acquisition/vest-date TTBR · Peak value = peak-date TTBR · Closing value = `31 Dec 2025` TTBR · Gross proceeds & dividends = transaction/credit-date TTBR.
    - Hard-stop standalone foreign bank accounts (**Table A1**), `401(k)`/`IRA`, and foreign real estate.
12. **`Form 67` generation, W-8BEN 25% DTAA Cap, `Schedule FSI` & `Schedule TR`:**
    - Generate a ready-to-file **`Form 67`** worksheet with India–US DTAA details: country `United States`, income nature (e.g., US Dividend under **Article 10(2)(b)**), `USD` gross income, Rule 115 SBI TTBR rate & date, `INR` income, `USD` & `INR` US tax withheld (1042-S / broker proof), Indian effective tax attributable, and **eligible FTC = `min(US tax withheld, 25% treaty cap on gross dividend, Indian tax attributable)`**.
    - Emit a **W-8BEN expiry warning** whenever US dividend withholding exceeds `25%` (e.g., `30%` statutory backup withholding).
    - Note both the legal **`Rule 128(9)`** deadline (`31 Mar 2027`, end of AY) and the best-practice recommendation to file `Form 67` *before* submitting ITR-2 to prevent CPC `143(1)` disallowance. Require supporting withholding evidence (`Doc ID`) before claiming credit in `Schedule TR` / `Part B-TTI`.
13. **Surcharge (`> ₹50 Lakh`), Statutory Caps & `Schedule AL` (`> ₹1 Crore`):**
    - Compute surcharge tiers (`10%`, `15%`, `25%`, and `37%` under Old Regime above `₹5 Cr`), **marginal relief** (`₹50L`, `₹1Cr`, `₹2Cr`, `₹5Cr`), **`15%` cap** on **all** `Sec 112` & `Sec 112A` LTCG (including **US equities `> 24m`**), `Sec 111A` STCG, and dividends — **excluding foreign STCG (`≤ 24m`)** which has no 15% cap — and **`25%` overall cap** under New Regime.
    - Decoupled threshold: when Total Taxable Income exceeds **`₹1 Crore`** (CBDT Notification No. 46/2026), auto-compute **`Schedule AL`** (assets & related liabilities at **cost** as of `31 Mar 2026`) and prompt the user for any missing static items (cash in hand, jewellery, vehicles, immovable property at cost).
14. **Taxes Collected at Source (`Schedule TCS`):**
    - Track refundable TCS credits from `Form 26AS` / `AIS` (e.g., `20%` LRS foreign remittances above `₹10 Lakh` for funding `Vested`/`Charles Schwab`, overseas tour packages, motor vehicle `> ₹10 Lakh`).

---

## Rule Provenance

No tax formula, threshold, slab, or FX rate may exist in code without:
- A dated statutory source reference (Act section, Rule number, India–US DTAA Article, Finance Act 2025 citation, or CBDT notification)
- An effective date
- Verification against the official AY 2026–27 ITR-2 JSON schema stored with checksum metadata in `reference/itr_schemas/`
