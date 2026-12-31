import { z } from 'zod';

const IsoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD');

export const SbiTtbrRowSchema = z.object({
  date: IsoDateSchema,
  currency: z.literal('USD'),
  tt_buy_rate: z.number().positive(),
  source: z.string().min(1),
});
export type SbiTtbrRow = z.infer<typeof SbiTtbrRowSchema>;

export const StockPriceRowSchema = z.object({
  date: IsoDateSchema,
  ticker: z.string().min(1).transform((t) => t.trim().toUpperCase()),
  currency: z.literal('USD'),
  close_usd: z.number().positive(),
  high_usd: z.number().positive().optional(),
  source: z.string().min(1),
});
export type StockPriceRow = z.infer<typeof StockPriceRowSchema>;

export interface Rule115RateLookup {
  event_date: string;
  target_month_end: string;
  matched_rate_date: string;
  tt_buy_rate: number;
  currency: 'USD';
  source: string;
}

export interface Cy2025PriceSummary {
  ticker: string;
  currency: 'USD';
  peak_price_usd: number;
  peak_price_date: string;
  peak_basis: 'high_usd' | 'close_usd';
  peak_source: string;
  closing_price_usd: number;
  closing_price_date: string;
  closing_source: string;
}

function splitCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      fields.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  fields.push(current.trim());
  return fields;
}

function parseCsvRecords(csvText: string): { headers: string[]; rows: Array<Record<string, string>> } {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  if (lines.length < 2) {
    throw new Error('CSV must contain a header row and at least one data row.');
  }

  const headerLine = lines[0]!;
  const headers = splitCsvLine(headerLine).map((h) => h.toLowerCase());
  const rows: Array<Record<string, string>> = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = splitCsvLine(lines[i]!);
    const record: Record<string, string> = {};
    for (let j = 0; j < headers.length; j += 1) {
      const header = headers[j]!;
      record[header] = values[j] ?? '';
    }
    rows.push(record);
  }

  return { headers, rows };
}

function assertHeaders(actual: string[], required: string[], datasetName: string): void {
  const missing = required.filter((col) => !actual.includes(col));
  if (missing.length > 0) {
    throw new Error(`${datasetName} CSV missing required column(s): ${missing.join(', ')}`);
  }
}

export function parseSbiTtbrCsv(csvText: string): SbiTtbrRow[] {
  const { headers, rows } = parseCsvRecords(csvText);
  assertHeaders(headers, ['date', 'currency', 'tt_buy_rate', 'source'], 'SBI TTBR');

  return rows.map((row, idx) => {
    const rate = Number(row['tt_buy_rate']);
    const currency = (row['currency'] ?? '').toUpperCase();
    const parsed = SbiTtbrRowSchema.safeParse({
      date: row['date'],
      currency,
      tt_buy_rate: rate,
      source: row['source'],
    });
    if (!parsed.success) {
      throw new Error(`Invalid SBI TTBR row ${idx + 2}: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
    }
    return parsed.data;
  });
}

export function parseStockPricesCsv(csvText: string): StockPriceRow[] {
  const { headers, rows } = parseCsvRecords(csvText);
  assertHeaders(headers, ['date', 'ticker', 'currency', 'close_usd', 'source'], 'US Stock Prices');

  return rows.map((row, idx) => {
    const closeUsd = Number(row['close_usd']);
    const rawHigh = (row['high_usd'] ?? '').trim();
    const highUsd = rawHigh.length > 0 ? Number(rawHigh) : undefined;
    const currency = (row['currency'] ?? '').toUpperCase();
    const parsed = StockPriceRowSchema.safeParse({
      date: row['date'],
      ticker: row['ticker'],
      currency,
      close_usd: closeUsd,
      high_usd: highUsd,
      source: row['source'],
    });
    if (!parsed.success) {
      throw new Error(`Invalid US Stock Prices row ${idx + 2}: ${parsed.error.issues[0]?.message ?? 'validation failed'}`);
    }
    return parsed.data;
  });
}

function getPreviousMonthEndIso(eventDate: string): string {
  const parsed = IsoDateSchema.safeParse(eventDate);
  if (!parsed.success) {
    throw new Error(`Invalid eventDate "${eventDate}" — expected YYYY-MM-DD.`);
  }
  const parts = eventDate.split('-').map(Number);
  const year = parts[0]!;
  const month = parts[1]!; // 1-indexed
  const lastDayPrevMonth = new Date(Date.UTC(year, month - 1, 0));
  const y = lastDayPrevMonth.getUTCFullYear();
  const m = String(lastDayPrevMonth.getUTCMonth() + 1).padStart(2, '0');
  const d = String(lastDayPrevMonth.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function lookupRule115PriorMonthEndRate(rows: SbiTtbrRow[], eventDate: string): Rule115RateLookup {
  const targetMonthEnd = getPreviousMonthEndIso(eventDate);
  const candidates = rows
    .filter((row) => row.date <= targetMonthEnd)
    .sort((a, b) => a.date.localeCompare(b.date));

  const matched = candidates[candidates.length - 1];
  if (!matched) {
    throw new Error(
      `No USD SBI TTBR rate found on or before ${targetMonthEnd} (for event date ${eventDate}). Never estimate exchange rates.`
    );
  }

  return {
    event_date: eventDate,
    target_month_end: targetMonthEnd,
    matched_rate_date: matched.date,
    tt_buy_rate: matched.tt_buy_rate,
    currency: 'USD',
    source: matched.source,
  };
}

export function lookupCy2025PeakAndClosingPrice(rows: StockPriceRow[], ticker: string): Cy2025PriceSummary {
  const normalizedTicker = ticker.trim().toUpperCase();
  const cy2025Rows = rows
    .filter((row) => row.ticker === normalizedTicker && row.date >= '2025-01-01' && row.date <= '2025-12-31')
    .sort((a, b) => a.date.localeCompare(b.date));

  if (cy2025Rows.length === 0) {
    throw new Error(`No CY 2025 USD price rows found for ticker "${normalizedTicker}".`);
  }

  let peakRow = cy2025Rows[0]!;
  let peakValue = peakRow.high_usd ?? peakRow.close_usd;
  let peakBasis: 'high_usd' | 'close_usd' = peakRow.high_usd !== undefined ? 'high_usd' : 'close_usd';

  for (const row of cy2025Rows) {
    const candidateValue = row.high_usd ?? row.close_usd;
    const candidateBasis: 'high_usd' | 'close_usd' = row.high_usd !== undefined ? 'high_usd' : 'close_usd';
    if (candidateValue > peakValue) {
      peakRow = row;
      peakValue = candidateValue;
      peakBasis = candidateBasis;
    }
  }

  const closingRow = cy2025Rows[cy2025Rows.length - 1]!;

  return {
    ticker: normalizedTicker,
    currency: 'USD',
    peak_price_usd: peakValue,
    peak_price_date: peakRow.date,
    peak_basis: peakBasis,
    peak_source: peakRow.source,
    closing_price_usd: closingRow.close_usd,
    closing_price_date: closingRow.date,
    closing_source: closingRow.source,
  };
}
