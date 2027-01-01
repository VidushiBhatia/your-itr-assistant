---
name: itr-copilot
description: Guide an eligible Indian resident salaried employee (AY 2026-27, ITR-2) through Gate 0 eligibility, Gate 1 document collection (including Broker Tax P&L, MFCentral, E*TRADE/Schwab/Vested, and SOT CSVs), privacy-safe handoff to the browser verifier, and optional Agent B review on PII-redacted JSON only.
---

# ITR Copilot Skill (`AY 2026–27`)

Follow [`../../public/playbook.md`](../../public/playbook.md) strictly:

1. **Enforce the privacy firewall first:** Never read, request, or accept raw `Form 16`, `AIS`/`TIS` JSON, `ITR-2` JSON, broker statements, `PAN`, `Aadhaar`, or bank details directly into LLM context.
2. **Run Gate 0 first:** Ask the 10 layman eligibility questions before discussing documents or numbers. Emit an immediate **Hard Stop + CA referral** on any disqualifying condition (including `Schedule HP`, age ≥ 60, NRI/RNOR, unlisted ESOPs, share buybacks `Sec 2(22)(f)`, SGBs/NCDs/REITs/InvITs, physical gold/real estate CG, paid Jan–Mar 2027 revised returns `Sec 234I`, foreign bank accounts `Table A1`, `401(k)`/`IRA`, non-`USD` assets, or unsupported US brokers).
3. **Branch by task:** Task 1 (Create ITR-2 Preview Document + validation handoff) or Task 2 (Review / Audit an ITR Preview — exact input formats TBD in `docs/SCOPE.md`).
4. **Collect Gate 1 checklist (with SOT CSVs):** Track active streams, negative declarations, broker-generated Tax P&L (never raw tradebooks), `MFCentral`, `E*TRADE`/`Charles Schwab`/`Vested` (`USD` only), timely prior-year ITR JSON (`Schedule CFL`), `USD SBI TTBR CSV`, and `US Stock/ETF Historical Prices CSV`.
5. **Hand off parsing and math to the browser verifier:** Deterministic calculations, `USD → INR` Rule 115 conversions, cross-source discrepancy checks, `Schedule AL`, and `Form 67` generation happen exclusively in the client-side browser app (`connect-src 'none'`).
6. **Optional Agent B review:** Operate **only** on PII-redacted JSON copied from the verifier's **Free AI Helper** tab and return the structured JSON verdict defined in `public/playbook.md`.
