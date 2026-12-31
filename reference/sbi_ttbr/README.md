# Historical `USD` SBI TTBR Rates (SOT)

Place verified, public, non-sensitive historical daily **`USD`** SBI Telegraphic Transfer Buying Rate (TTBR) CSVs covering **Dec 2024 – Mar 2026** (for Income Tax Rule 115 conversions and `CY 2025` `Schedule FA`) here:

`usd_sbi_ttbr_cy2025_fy2025_26.csv`

Required columns:

`date,currency,tt_buy_rate,source`

- `date`: ISO date (`YYYY-MM-DD`)
- `currency`: must be `USD`
- `tt_buy_rate`: positive numeric INR rate per 1 USD
- `source`: public source citation and retrieval date

Record dataset metadata and SHA-256 checksum in [../manifest.json](../manifest.json). Never commit synthetic guesses as official SBI rates.
