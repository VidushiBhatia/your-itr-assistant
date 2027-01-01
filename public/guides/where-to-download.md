# Where to Download Your Tax Documents (`AY 2026–27` / `FY 2025–26`)

Keep all downloaded files strictly on your local computer. **Never upload them to cloud AI chats.** Use them only inside the private ITR Copilot browser verifier.

## 1. AIS, TIS JSON & Form 26AS (Income Tax Portal)
1. Log in to `incometax.gov.in` (never share your login/OTP with any tool).
2. Go to **AIS** → open **Annual Information Statement (AIS)** and **Taxpayer Information Summary (TIS)** → download **JSON** for **FY 2025–26 (AY 2026–27)**.
3. Go to **e-File → Income Tax Returns → View Form 26AS** (redirects to TRACES) → download **AY 2026–27** Annual Tax Statement to verify TDS section codes (`192`/`194`/`194A`), **TCS credits (`Schedule TCS`)**, and challans.

## 2. Form 16 (Part A & Part B)
- Download from **every** employer you worked for during `1 Apr 2025 – 31 Mar 2026` (job switch = multiple Form 16s).
- Confirm Part B reflects `Sec 17(2)` RSU/ESPP perquisites and Corporate NPS `80CCD(2)` if applicable.

## 3. Indian Broker Tax P&L Report *(Strictly Required — No Raw Tradebooks)*
- Download the **FY 2025–26 Tax P&L / Capital Gains report** (CSV/XLSX) from your Indian broker (e.g., Zerodha Console, Groww Reports, Upstox Reports).
- Ensure it separates intraday/F&O (which are out of scope!) from delivery equity trades.

## 4. `MFCentral` / CAMS / KFintech Consolidated Capital Gains Statement
- Log in to `mfcentral.com` → **Statements** → **Capital Gains Statement** for `1 Apr 2025 – 31 Mar 2026`.
- Alternatively download consolidated capital-gains statements from CAMS or KFintech covering **all** PAN-linked mutual fund folios.

## 5. Prior-Year Timely-Filed ITR JSON (For `Schedule CFL`)
- On `incometax.gov.in` → **e-File → Income Tax Returns → View Filed Returns**.
- Download the **JSON** (and ITR-V acknowledgement confirming timely filing) for any prior AY with carried-forward capital losses.

## 6. US Brokerage Exports (`USD` Only — Locked to 3 Platforms)
- **`E*TRADE`:** Tax Center / Stock Plan → Gains & Losses, Release/Vest Confirmations (`Sec 17(2)` FMV cross-check), Year-End 1042-S / Dividend statements, and `CY 2025` holdings snapshot.
- **`Charles Schwab`:** Statements & Tax Forms → Realized Gain/Loss, Equity Award vest/release reports, 1042-S / Dividend summary, and `CY 2025` account statement.
- **`Vested`:** Reports / Tax Documents → `FY 2025–26` Indian Tax Report (`Schedule CG` / `FA` / `OS` exports) and `CY 2025` holdings/dividend statements.

## 7. Source-of-Truth (SOT) Reference CSVs (`USD` FX & US Stock Prices)
To ensure zero guessed numbers for `Schedule CG`, `Schedule OS`, `Schedule FA` (`CY 2025`), and `Form 67`:
- **`USD SBI TTBR CSV`:** Required columns `date,currency,tt_buy_rate,source` covering **Dec 2024 – Mar 2026** (published public SBI Telegraphic Transfer Buying Rates for `USD`).
- **`US Stock/ETF Historical Prices CSV`:** Required columns `date,ticker,currency,close_usd,high_usd,source` covering **1 Jan 2025 – 31 Mar 2026** for every US ticker you held or traded in `CY 2025` / `FY 2025–26`.
