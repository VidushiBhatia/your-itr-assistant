# ITR Copilot — Public FAQs (`AY 2026–27`)

This FAQ records every **public, user-facing decision** about what ITR Copilot supports, how it protects your privacy, and why certain boundaries exist. It is updated alongside each release phase.

## Privacy & Free Access

### Is this really free and 100% private?
Yes. ITR Copilot runs entirely inside your web browser as a static page hosted on GitHub Pages. There is no backend server, no account signup, no paid subscription, and no analytics tracker. Production builds enforce a strict browser security rule (`connect-src 'none'`) that blocks outbound network uploads.

### Do I need Python, a terminal, or a paid AI subscription?
No. You only need a modern web browser (Chrome, Safari, Edge, or Firefox). All deterministic tax checks work offline without any AI subscription. If you want conversational guidance or a second-opinion sanity check, you can optionally use free **ChatGPT**, **Gemini**, or **Claude** with the single-file Playbook and PII-redacted prompts from the **Free AI Helper** tab.

### How does saving my profile locally work in Gate 0?
When you answer the Gate 0 eligibility questions, your non-sensitive answers (Yes/No choices, selected task, filing window, and optional short label) are saved only in your own browser's `localStorage` so you do not have to re-answer them next time. Whenever an older saved profile is loaded, the app shows a clear warning banner so you double-check your answers — and you can wipe it anytime with **Clear Saved Profile & Start Fresh**.

### Are my uploaded tax files saved in browser `localStorage`?
No. Only your anonymous Yes/No checklist toggles (Gate 0 and Gate 1) are cached in `localStorage`. Every file you drop into Gate 1 stays strictly inside temporary browser memory and clears automatically when you refresh or close the tab.

### What are Negative Declarations in Gate 1?
When you answer **No** to an income stream (for example, no mutual funds or no US stocks), the app automatically creates a signed **Negative Declaration** stating that you have zero activity in that stream for FY 2025–26. This ensures nothing is accidentally skipped without requiring blank dummy documents.

### Why shouldn't I upload Form 16 or AIS JSON directly to a free AI chat?
Free tiers of cloud LLMs may retain prompts for service improvement or model training. Keep raw Form 16s, AIS/TIS JSON, broker statements, PAN, Aadhaar, and bank details strictly inside the private browser verifier. Use the **Free AI Helper** tab to strip personal identifiers and inspect the redacted preview before copying anything to a chat.

## Tasks & Scope Decisions

### What are the two ways to use this tool (Task 1 vs Task 2)?
**Task 1 — Create an ITR-2 Preview Document** guides you from source documents to a copy-ready filing dossier (with an option to validate the output afterward using Task 2). **Task 2 — Review / Audit an ITR Preview** checks an existing draft return against your source documents and gives a Red/Yellow/Green audit. Exact accepted input formats for Task 2 are being finalized before the Task 2 auditor release.

### Why only AY 2026–27 and timely or fee-free revised returns before 31 Dec 2026?
Supporting a single tax year (**AY 2026–27 / FY 2025–26**) keeps every slab, capital-gains rule, and surcharge formula exact and easy to audit. Only timely original returns (`u/s 139(1)`) or **fee-free** revised returns (`u/s 139(5)`) filed on or before **31 Dec 2026** are supported. While Union Budget 2026 extended the statutory `139(5)` deadline to **31 Mar 2027** with a `Sec 234I` fee (`₹1,000` if total income `≤ ₹5L`, `₹5,000` if `> ₹5L`), v1 intentionally stops at `31 Dec 2026` — paid Jan–Mar 2027 revisions, belated (`139(4)`), updated (`ITR-U`), defective notices, and rectifications are best handled by a CA.

### Can I switch to the Old Tax Regime on a revised return?
Only if your **original** return was filed on time on or before the `u/s 139(1)` due date. When you select the revised-return option in Gate 0, ITR Copilot reminds you of this deadline automatically.

### Why are senior citizens (60+), NRIs/RNORs, business owners, freelancers, and company directors excluded?
To keep guidance accurate and safe without hidden edge cases, v1 focuses strictly on one clear lane: salaried individuals under age 60 who have always lived in India as Resident & Ordinarily Resident (ROR) and work for listed companies or Indian subsidiaries of listed MNCs. Senior slabs (`80TTB`), residency/split-year DTAA rules, business/professional returns (`ITR-3`/`ITR-4`), and director/partner disclosures require tailored CA review.

### Why is rental property / home loan interest (`Schedule HP`) excluded while HRA is allowed?
House Property (`Schedule HP` — rental income, municipal taxes, co-ownership splits, and home-loan interest `u/s 24(b)`) adds significant complexity across regimes and is deferred beyond v1. Simple **HRA exemption (`u/s 10(13A)`)** for salaried employees paying rent under the Old Regime is supported.

### Why are unlisted ESOPs, share buybacks, SGBs, bonds/NCDs, REITs/InvITs, physical gold/real estate CG, intraday, F&O, and crypto excluded?
Each of these carries specialized valuation, schedule, taxation, or indexation rules (`Sec 2(22)(f)` deemed dividend + `Sec 46A` capital loss for FY 2025–26 share buybacks, `Schedule VDA`, `ITR-3`, `Sec 54` exemptions, unlisted share disclosures, SGB/NCD interest vs maturity rules). Rather than guessing or giving partial math, Gate 0 stops cleanly and recommends a qualified Chartered Accountant.

## Documents, Indian Investments & US Equity

### Why do I need broker-generated Tax P&L reports and `MFCentral` instead of raw tradebooks?
Reconstructing FIFO holding periods, corporate actions, and grandfathering from raw contract notes or tradebooks is error-prone. ITR Copilot relies strictly on **broker-generated Tax P&L reports** and **`MFCentral` / CAMS / KFintech** consolidated statements — and cross-checks them against `AIS`/`TIS` to flag missing folios or reporting mismatches.

### Why are foreign holdings limited to US-listed stocks/ETFs in USD on E\*TRADE, Charles Schwab, and Vested?
Broker export formats and tax documents differ wildly across countries and platforms. Locking v1 to **three US platforms** (`E*TRADE`, `Charles Schwab`, `Vested`) and **`USD` only** lets us validate every calculation, RSU/ESPP `Sec 17(2)` cost-basis check, and ready-to-file **`Form 67`** worksheet reliably. Standalone foreign bank accounts (`Schedule FA` Table A1), foreign pensions (`401(k)`/`IRA`), and non-US stocks/currencies are excluded.

### Why do I need `USD SBI TTBR` and `US Stock Prices` CSV files?
Indian tax law requires converting foreign income, capital gains, dividends, and `Schedule FA` values using official **SBI Telegraphic Transfer Buying Rates (`TTBR`)** and verifiable share prices. Requiring dated public CSVs as your **Source of Truth (SOT)** guarantees zero guessed exchange rates or peak/closing stock prices.

### Why was my Indian broker tradebook or contract note rejected?
Raw tradebooks and contract notes force a tool to reconstruct FIFO lots, splits, and corporate actions from scratch, which risks mismatching official broker reporting. Gate 1 rejects raw tradebooks so you always upload your broker-generated **Tax P&L / Capital Gains report** instead.

### How are my `USD SBI TTBR` and `US Stock Prices` CSVs validated?
As soon as you drop either SOT CSV into Gate 1, the browser checks required columns, date format (`YYYY-MM-DD`), positive numeric rates/prices, and strictly enforces **`USD` only** (rejecting any non-USD rows immediately).

### What does the Cross-Source Discrepancy Check look for?
In Phase 3 (**Parse & Reconcile**), ITR Copilot compares your uploaded sources side by side: `AIS` vs `Form 16` (gross salary & TDS), multi-employer duplicate standard deduction warnings, `AIS` vs bank savings/FD interest, `AIS` vs combined Indian dividends, `AIS` vs broker **Tax P&L** (also catching out-of-scope intraday/F&O rows), `AIS` vs **`MFCentral`**, prior-year **`Schedule CFL`** timely filing / 8-year expiry, and any contradiction against your Gate 1 Negative Declarations.

### What should I do if my bank interest or capital gains don't match AIS?
If your actual bank statements are **higher** than AIS (common below reporting thresholds), always report the higher actual amount. If AIS is **higher** than your broker Tax P&L or `MFCentral`, first check whether a second broker account, bank account, or MF folio is missing — only submit **AIS Feedback** on the Income Tax Portal if the AIS entry is factually wrong or duplicated.

### Which file formats parse automatically inside the browser?
`AIS`/`TIS` JSON, prior-year ITR JSON (`Schedule CFL`), bank interest/dividend CSV/JSON, broker-generated Tax P&L CSV (with a live column mapper), `MFCentral` CSV/JSON, and both `USD` SOT CSVs parse directly in memory. For binary `Form 16` PDFs, the **Parse & Reconcile** tab offers quick local confirmation fields so zero heavy PDF libraries are needed.

### Why does `Schedule FA` use Jan–Dec 2025 while the rest of my return uses Apr 2025–Mar 2026?
Indian income tax (`Schedule S`, `OS`, `CG`) follows the Indian Financial Year (**1 Apr 2025 – 31 Mar 2026**). However, foreign-asset disclosure in **`Schedule FA`** legally requires the **foreign calendar year (1 Jan 2025 – 31 Dec 2025)**. ITR Copilot keeps both windows strictly separated.

## Phase 4 — Tax Regimes, Surcharge & Schedule AL (`AY 2026–27`)

### How does the ₹12 Lakh `Sec 87A` rebate work under the New Tax Regime?
For **AY 2026–27 (`Sec 115BAC(1A)`)**, resident individuals whose **total taxable income (including special-rate CG)** is up to **₹12,00,000** get a rebate up to **₹60,000** (with marginal relief up to **₹12,70,588**). However, **special-rate capital gains (`Sec 111A` at 20%, `Sec 112`/`112A` at 12.5%) are strictly excluded** from the New Regime `87A` rebate amount and are taxed separately.

### How are simple HRA (`Sec 10(13A)`) and Corporate NPS (`Sec 80CCD(2)`) calculated?
Under the **Old Regime**, simple HRA uses the statutory minimum of: actual HRA received, rent paid minus 10% of `Basic + DA`, and **50%** (**4 metros only for `FY 2025–26`: Delhi, Mumbai, Kolkata, Chennai**) or **40%** non-metro (**Bengaluru, Hyderabad, Pune, and Ahmedabad remain 40% in `FY 2025–26`**). The app flags a landlord PAN reminder above **₹1,00,000** annual rent and a **`Sec 194-IB` 2% rent TDS alert** above **₹50,000/month**. Corporate NPS (`Sec 80CCD(2)`) is allowed in **both** regimes, capped at **14%** of `Basic + DA` under the New Regime and **10%** under the Old Regime.

### What happens if my Total Taxable Income exceeds ₹50 Lakh vs ₹1 Crore?
**Surcharge** triggers above **₹50 Lakh** (`10%`, `15%`, `25%`, and `37%` under Old Regime above ₹5 Cr) with exact **marginal relief**, a **15% cap** on **all** `Sec 112` & `112A` LTCG (including US equities `> 24m`), `111A` STCG, and dividends (not foreign STCG `≤ 24m`), and a **25% overall cap** under the New Regime. Mandatory **`Schedule AL`** (assets & related liabilities at **cost** as of `31 Mar 2026`) is decoupled and triggers only above **₹1 Crore** per CBDT Notification No. 46/2026.
