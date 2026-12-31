# Public reference data

Store only public, non-sensitive, dated Source-of-Truth (SOT) reference datasets here:

- `itr_schemas/`: official **AY 2026–27** ITR-2 JSON schema
- `sbi_ttbr/`: historical **`USD` SBI Telegraphic Transfer Buying Rates** (`CY 2025` / `FY 2025–26`) for Income Tax Rule 115 conversions
- `stock_prices/`: historical **`USD` US stock/ETF daily prices** (`CY 2025` / `FY 2025–26`) for `Schedule FA` initial, peak, and closing valuations
- `manifest.json`: tracks dataset status, expected schema/columns, source URL, effective date, retrieval date, and SHA-256 checksum

Record source, effective date, retrieval date, and checksum for every downloaded dataset. Never commit synthetic guesses as official reference data.
