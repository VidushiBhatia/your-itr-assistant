export interface ParsedCsvTable {
  headers: string[];
  rows: Array<Record<string, string>>;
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

export function parseCsvTable(csvText: string): ParsedCsvTable {
  const lines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'));

  if (lines.length < 2) {
    throw new Error('CSV must contain a header row and at least one data row.');
  }

  const headers = splitCsvLine(lines[0]!).map((h) => h.trim().toLowerCase());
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

export function parseInrNumber(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : 0;
  }
  if (typeof raw !== 'string') return 0;

  let cleaned = raw.trim();
  if (cleaned === '' || cleaned === '-' || cleaned === '—' || cleaned.toLowerCase() === 'n/a') {
    return 0;
  }

  let negative = false;
  if (cleaned.startsWith('(') && cleaned.endsWith(')')) {
    negative = true;
    cleaned = cleaned.slice(1, -1);
  }

  cleaned = cleaned.replace(/[₹,\s]/g, '');
  const value = Number(cleaned);
  if (!Number.isFinite(value)) return 0;
  return negative ? -value : value;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export type DividendQuarterKey =
  | 'Q1_APR_JUN15'
  | 'Q2_JUN16_SEP15'
  | 'Q3_SEP16_DEC15'
  | 'Q4_DEC16_MAR15'
  | 'Q5_MAR16_MAR31';

/**
 * Maps an ISO date (YYYY-MM-DD) within FY 2025-26 to the exact Indian Income Tax
 * Section 234C dividend/capital-gains installment period.
 */
export function bucketDividendQuarter(isoDate: string): DividendQuarterKey {
  const match = /^\d{4}-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return 'Q4_DEC16_MAR15';
  const month = Number(match[1]);
  const day = Number(match[2]);
  const md = month * 100 + day;

  if (md >= 401 && md <= 615) return 'Q1_APR_JUN15';
  if (md >= 616 && md <= 915) return 'Q2_JUN16_SEP15';
  if (md >= 916 && md <= 1215) return 'Q3_SEP16_DEC15';
  if (md >= 101 && md <= 315) return 'Q4_DEC16_MAR15';
  if (md >= 1216 && md <= 1231) return 'Q4_DEC16_MAR15';
  return 'Q5_MAR16_MAR31';
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}
