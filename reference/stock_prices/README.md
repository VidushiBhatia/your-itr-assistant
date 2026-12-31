# US Stock & ETF Historical Prices (SOT)

Place verified, public, non-sensitive historical daily price CSVs (`USD` only) for US-listed stocks and ETFs held in `CY 2025` / `FY 2025–26` here.

Required columns:

`date,ticker,currency,close_usd,high_usd,source`

- `date`: ISO date (`YYYY-MM-DD`)
- `ticker`: US-listed ticker symbol (e.g., `ACME`)
- `currency`: must be `USD`
- `close_usd`: positive closing price in USD
- `high_usd`: optional positive intraday high price in USD (used for `Schedule FA` peak valuation when present; falls back to `close_usd`)
- `source`: public source citation (e.g., exchange/provider name and retrieval date)

Record the dataset metadata and SHA-256 checksum in [../manifest.json](../manifest.json).
