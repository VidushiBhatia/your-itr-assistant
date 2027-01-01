import { z } from 'zod';
import {
  AssessmentYearSchema,
  SupportedUsBrokerSchema,
  type Confidence,
  type DocId,
  type SupportedUsBroker,
  type TaskMode,
} from '../models/common.js';
import { parseSbiTtbrCsv, parseStockPricesCsv } from '../reference/sot.js';
import { sha256Hex } from '../utils/hash.js';
import type { Gate0SignOff } from './gate0.js';

export const GATE_1_STORAGE_KEY = 'itr_copilot_gate1_toggles_v1';

export const Gate1AnswerValueSchema = z.enum(['yes', 'no']);
export type Gate1AnswerValue = z.infer<typeof Gate1AnswerValueSchema>;

export const Gate1ToggleIdSchema = z.enum([
  'has_multiple_employers',
  'has_bank_interest_or_dividends',
  'claiming_hra_old_regime',
  'has_corporate_nps',
  'has_indian_listed_equities',
  'has_indian_mutual_funds',
  'has_prior_year_capital_losses',
  'has_us_equity',
  'total_income_above_50_lakh',
]);
export type Gate1ToggleId = z.infer<typeof Gate1ToggleIdSchema>;

export interface Gate1ToggleMeta {
  id: Gate1ToggleId;
  order: number;
  title: string;
  question: string;
  helperText?: string;
  negativeDeclarationText: string;
}

export const GATE_1_TOGGLES: readonly Gate1ToggleMeta[] = [
  {
    id: 'has_multiple_employers',
    order: 1,
    title: 'Job Switch / Multiple Employers',
    question: 'Did you switch jobs (more than one employer in FY 2025–26)?',
    helperText: 'Selecting Yes requires Form 16 from every employer you worked for.',
    negativeDeclarationText:
      'I confirm I worked for only a single employer during FY 2025–26 (no job switch).',
  },
  {
    id: 'has_bank_interest_or_dividends',
    order: 2,
    title: 'Savings / FD Interest & Indian Dividends',
    question: 'Did you earn savings/FD/RD bank interest or Indian dividends in FY 2025–26?',
    negativeDeclarationText:
      'I declare zero savings, FD/RD interest, and zero Indian dividend income in FY 2025–26.',
  },
  {
    id: 'claiming_hra_old_regime',
    order: 3,
    title: 'Simple HRA Tax Saving (Old Regime)',
    question: 'Are you paying rent and want to check simple HRA tax saving (Sec 10(13A)) under the Old Tax Regime?',
    helperText: 'Schedule HP (rental income / home-loan 24(b)) remains excluded.',
    negativeDeclarationText:
      'I am not claiming HRA exemption u/s 10(13A) for FY 2025–26.',
  },
  {
    id: 'has_corporate_nps',
    order: 4,
    title: 'Corporate NPS (Sec 80CCD(2))',
    question: 'Does your employer contribute to Corporate NPS (Sec 80CCD(2))?',
    helperText: 'Employer NPS contribution is allowed even under the default New Tax Regime.',
    negativeDeclarationText:
      'I confirm I have no employer Corporate NPS contribution u/s 80CCD(2) in FY 2025–26.',
  },
  {
    id: 'has_indian_listed_equities',
    order: 5,
    title: 'Indian Listed Stocks (Delivery Only)',
    question: 'Did you sell listed Indian stocks (delivery only) in FY 2025–26?',
    helperText: 'Requires a broker-generated Tax P&L report — raw tradebooks are rejected.',
    negativeDeclarationText:
      'I declare zero delivery sales of listed Indian equities in FY 2025–26.',
  },
  {
    id: 'has_indian_mutual_funds',
    order: 6,
    title: 'Indian Mutual Funds',
    question: 'Did you sell/redeem Indian mutual funds or receive MF dividends in FY 2025–26?',
    helperText: 'Uses MFCentral, CAMS, or KFintech consolidated capital-gains statements.',
    negativeDeclarationText:
      'I declare zero Indian mutual fund redemptions or MF dividend income in FY 2025–26.',
  },
  {
    id: 'has_prior_year_capital_losses',
    order: 7,
    title: 'Prior-Year Capital Loss Carry-Forward (Schedule CFL)',
    question: 'Are you carrying forward capital losses from an earlier tax year (Schedule CFL)?',
    helperText: 'Requires the timely-filed prior-year ITR JSON to verify carry-forward eligibility.',
    negativeDeclarationText:
      'I confirm I have no brought-forward capital losses to claim in Schedule CFL.',
  },
  {
    id: 'has_us_equity',
    order: 8,
    title: 'US-Listed RSUs, ESPPs, Stocks & ETFs (USD)',
    question:
      'Did you hold, vest, receive dividends from, or sell US-listed RSUs, ESPPs, stocks, or ETFs (USD) during CY 2025 / FY 2025–26?',
    helperText:
      'Locked to E*TRADE, Charles Schwab, and Vested. Requires both SOT CSVs (USD SBI TTBR & US Stock Prices).',
    negativeDeclarationText:
      'I declare zero foreign assets, US-listed RSUs, ESPPs, stocks, ETFs, or US dividends in CY 2025 / FY 2025–26.',
  },
  {
    id: 'total_income_above_50_lakh',
    order: 9,
    title: 'Total Income Above ₹50 Lakh (Surcharge; Schedule AL > ₹1 Cr)',
    question:
      'Is your total FY 2025–26 income expected to exceed ₹50 Lakh (triggers Surcharge; Schedule AL triggers above ₹1 Crore)?',
    negativeDeclarationText:
      'I expect my total taxable income for FY 2025–26 to be ₹50 Lakh or below (neither Surcharge nor Schedule AL applies).',
  },
];

export const Gate1TogglesSchema = z.object({
  has_multiple_employers: Gate1AnswerValueSchema.nullable(),
  has_bank_interest_or_dividends: Gate1AnswerValueSchema.nullable(),
  claiming_hra_old_regime: Gate1AnswerValueSchema.nullable(),
  has_corporate_nps: Gate1AnswerValueSchema.nullable(),
  has_indian_listed_equities: Gate1AnswerValueSchema.nullable(),
  has_indian_mutual_funds: Gate1AnswerValueSchema.nullable(),
  has_prior_year_capital_losses: Gate1AnswerValueSchema.nullable(),
  has_us_equity: Gate1AnswerValueSchema.nullable(),
  total_income_above_50_lakh: Gate1AnswerValueSchema.nullable(),
});
export type Gate1Toggles = z.infer<typeof Gate1TogglesSchema>;

export const Gate1StreamSelectionSchema = z.object({
  toggles: Gate1TogglesSchema,
  us_brokers: z.array(SupportedUsBrokerSchema),
});
export type Gate1StreamSelection = z.infer<typeof Gate1StreamSelectionSchema>;

export function createEmptyGate1Selection(): Gate1StreamSelection {
  return {
    toggles: {
      has_multiple_employers: null,
      has_bank_interest_or_dividends: null,
      claiming_hra_old_regime: null,
      has_corporate_nps: null,
      has_indian_listed_equities: null,
      has_indian_mutual_funds: null,
      has_prior_year_capital_losses: null,
      has_us_equity: null,
      total_income_above_50_lakh: null,
    },
    us_brokers: [],
  };
}

export function createDemoGate1Selection(): Gate1StreamSelection {
  return {
    toggles: {
      has_multiple_employers: 'no',
      has_bank_interest_or_dividends: 'yes',
      claiming_hra_old_regime: 'yes',
      has_corporate_nps: 'yes',
      has_indian_listed_equities: 'yes',
      has_indian_mutual_funds: 'yes',
      has_prior_year_capital_losses: 'no',
      has_us_equity: 'yes',
      total_income_above_50_lakh: 'no',
    },
    us_brokers: ['CHARLES_SCHWAB'],
  };
}

export const DocumentCategorySchema = z.enum([
  'AIS_JSON',
  'TIS_JSON',
  'FORM_26AS',
  'FORM_16',
  'BANK_INTEREST_DIVIDEND',
  'HRA_RENT_SUMMARY',
  'BROKER_TAX_PNL',
  'RAW_TRADEBOOK_REJECTED',
  'MFCENTRAL_STATEMENT',
  'PRIOR_YEAR_ITR_JSON',
  'US_BROKER_ETRADE',
  'US_BROKER_SCHWAB',
  'US_BROKER_VESTED',
  'SOT_SBI_TTBR_USD_CSV',
  'SOT_US_STOCK_PRICES_CSV',
  'DRAFT_ITR2_PREVIEW',
  'UNCLASSIFIED',
]);
export type DocumentCategory = z.infer<typeof DocumentCategorySchema>;

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  AIS_JSON: 'AIS JSON (Annual Information Statement)',
  TIS_JSON: 'TIS JSON (Taxpayer Information Summary)',
  FORM_26AS: 'Form 26AS (Annual Tax Statement — TDS/TCS)',
  FORM_16: 'Form 16 (Part A & B)',
  BANK_INTEREST_DIVIDEND: 'Bank Interest & Indian Dividend Statement',
  HRA_RENT_SUMMARY: 'HRA / Rent Receipts Summary',
  BROKER_TAX_PNL: 'Indian Broker Tax P&L Report',
  RAW_TRADEBOOK_REJECTED: 'Raw Tradebook / Contract Note (Rejected)',
  MFCENTRAL_STATEMENT: 'MFCentral / CAMS / KFintech Statement',
  PRIOR_YEAR_ITR_JSON: 'Prior-Year Timely ITR JSON (Schedule CFL)',
  US_BROKER_ETRADE: 'E*TRADE Statement (USD)',
  US_BROKER_SCHWAB: 'Charles Schwab Statement (USD)',
  US_BROKER_VESTED: 'Vested Tax Report / Statement (USD)',
  SOT_SBI_TTBR_USD_CSV: 'SOT CSV: USD SBI TTBR Rates',
  SOT_US_STOCK_PRICES_CSV: 'SOT CSV: US Stock/ETF Historical Prices',
  DRAFT_ITR2_PREVIEW: 'Draft ITR-2 Preview (Task 2 Input — TBD)',
  UNCLASSIFIED: 'Unclassified (Select Type)',
};

export const DOCUMENT_DOWNLOAD_GUIDES: Record<DocumentCategory, string> = {
  AIS_JSON:
    'Log in to incometax.gov.in → AIS → Annual Information Statement (FY 2025–26 / AY 2026–27) → Download JSON.',
  TIS_JSON:
    'Log in to incometax.gov.in → AIS → Taxpayer Information Summary (FY 2025–26) → Download JSON.',
  FORM_26AS:
    'Log in to incometax.gov.in → e-File → Income Tax Returns → View Form 26AS (redirects to TRACES) → Download AY 2026–27 statement for TDS/TCS & challan verification.',
  FORM_16:
    'Download Form 16 (Part A & Part B) from your employer payroll portal for FY 2025–26. If you switched jobs, collect one from every employer.',
  BANK_INTEREST_DIVIDEND:
    'Download FY 2025–26 interest certificates (savings & FD/RD) from each bank net-banking portal plus dividend statements from your broker/demat.',
  HRA_RENT_SUMMARY:
    'Gather total FY 2025–26 rent paid, city (metro/non-metro), and landlord PAN if annual rent exceeds ₹1,00,000.',
  BROKER_TAX_PNL:
    'From Zerodha Console / Groww Reports / Upstox Reports, download the FY 2025–26 Tax P&L / Capital Gains report (CSV/XLSX). Do not upload raw tradebooks.',
  RAW_TRADEBOOK_REJECTED:
    'Raw tradebooks and contract notes are not accepted in v1. Download your broker-generated Tax P&L summary instead.',
  MFCENTRAL_STATEMENT:
    'Log in to mfcentral.com → Statements → Capital Gains Statement (1 Apr 2025 – 31 Mar 2026), or download consolidated CAS from CAMS/KFintech.',
  PRIOR_YEAR_ITR_JSON:
    'On incometax.gov.in → e-File → Income Tax Returns → View Filed Returns → Download the JSON (and verify timely filing for Schedule CFL).',
  US_BROKER_ETRADE:
    'E*TRADE → Tax Center / Stock Plan → Gains & Losses, Release/Vest Confirmations (Sec 17(2) FMV), 1042-S/Dividend statement, and CY 2025 holdings.',
  US_BROKER_SCHWAB:
    'Charles Schwab → Statements & Tax Forms → Realized Gain/Loss, Equity Award vest/release reports, 1042-S/Dividend summary, and CY 2025 statement.',
  US_BROKER_VESTED:
    'Vested → Reports / Tax Documents → FY 2025–26 Indian Tax Report (CG / FA / OS exports) and CY 2025 holdings/dividend statements.',
  SOT_SBI_TTBR_USD_CSV:
    'Provide a public USD SBI TTBR CSV with columns: date,currency,tt_buy_rate,source covering Dec 2024 – Mar 2026 (Rule 115 & CY 2025 Schedule FA).',
  SOT_US_STOCK_PRICES_CSV:
    'Provide a public US Stock/ETF daily price CSV with columns: date,ticker,currency,close_usd,high_usd,source covering 1 Jan 2025 – 31 Mar 2026 for all US tickers held.',
  DRAFT_ITR2_PREVIEW:
    'Task 2 accepted input formats are still TBD (see docs/SCOPE.md). You may attach an ITR-2 JSON draft as a placeholder for now.',
  UNCLASSIFIED:
    'Auto-detection could not identify this file. Choose the matching document type from the dropdown in the Master Document Index.',
};

export interface SotValidationSummary {
  kind: 'SBI_TTBR' | 'US_STOCK_PRICES';
  valid: boolean;
  row_count?: number;
  date_range?: string;
  tickers?: string[];
  error?: string;
}

export interface IndexedDocument {
  doc_id: DocId;
  file_name: string;
  file_size_bytes: number;
  sha256: string;
  category: DocumentCategory;
  auto_detected_category: DocumentCategory;
  confidence: Confidence;
  sot_validation?: SotValidationSummary;
  warnings: string[];
  added_at: string;
}

export function formatDocId(sequenceNumber: number): DocId {
  return `DOC-${String(sequenceNumber).padStart(3, '0')}`;
}

function getCsvHeaderLine(textContent: string): string[] {
  const firstLine = textContent
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => line.length > 0 && !line.startsWith('#'));
  if (!firstLine) return [];
  return firstLine
    .split(',')
    .map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
}

function validateSbiTtbrContent(textContent: string): SotValidationSummary {
  try {
    const rows = parseSbiTtbrCsv(textContent);
    const dates = rows.map((r) => r.date).sort();
    return {
      kind: 'SBI_TTBR',
      valid: true,
      row_count: rows.length,
      date_range: `${dates[0]} → ${dates[dates.length - 1]}`,
    };
  } catch (err) {
    return {
      kind: 'SBI_TTBR',
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid USD SBI TTBR CSV',
    };
  }
}

function validateStockPricesContent(textContent: string): SotValidationSummary {
  try {
    const rows = parseStockPricesCsv(textContent);
    const dates = rows.map((r) => r.date).sort();
    const tickers = Array.from(new Set(rows.map((r) => r.ticker))).sort();
    return {
      kind: 'US_STOCK_PRICES',
      valid: true,
      row_count: rows.length,
      date_range: `${dates[0]} → ${dates[dates.length - 1]}`,
      tickers,
    };
  } catch (err) {
    return {
      kind: 'US_STOCK_PRICES',
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid US Stock Prices CSV',
    };
  }
}

function detectJsonCategory(textContent: string): DocumentCategory | null {
  try {
    const parsed: unknown = JSON.parse(textContent);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const obj = parsed as Record<string, unknown>;
    const serializedKeys = Object.keys(obj).join(' ').toLowerCase();
    const rawSample = textContent.slice(0, 4000).toLowerCase();

    if (
      'itr2' in obj ||
      'ITR' in obj ||
      rawSample.includes('form_itr2') ||
      rawSample.includes('schedules') && rawSample.includes('partb_tti')
    ) {
      if (rawSample.includes('2026-27') || rawSample.includes('2026')) {
        return 'DRAFT_ITR2_PREVIEW';
      }
      return 'PRIOR_YEAR_ITR_JSON';
    }

    if (
      serializedKeys.includes('ais') ||
      rawSample.includes('annualinformationstatement') ||
      (Array.isArray(obj['entries']) && (rawSample.includes('tds-192') || rawSample.includes('sft-')))
    ) {
      return 'AIS_JSON';
    }

    if (serializedKeys.includes('tis') || rawSample.includes('taxpayerinformationsummary')) {
      return 'TIS_JSON';
    }

    return null;
  } catch {
    return null;
  }
}

export function classifyLocalFile(input: {
  fileName: string;
  fileSizeBytes: number;
  sha256: string;
  textContent?: string;
  sequenceNumber: number;
  addedAt?: string;
}): IndexedDocument {
  const lowerName = input.fileName.toLowerCase();
  const isCsv = lowerName.endsWith('.csv');
  const isJson = lowerName.endsWith('.json');
  const warnings: string[] = [];

  let category: DocumentCategory = 'UNCLASSIFIED';
  let confidence: Confidence = 'parsed_review';
  let sotValidation: SotValidationSummary | undefined;

  // 1. Raw tradebook / contract-note hard stop (checked early)
  if (/tradebook|trade_book|trade-book|contract_note|contract-note|order_history/.test(lowerName)) {
    category = 'RAW_TRADEBOOK_REJECTED';
    confidence = 'exact';
    warnings.push(
      'Raw tradebooks and contract notes are rejected in v1. Please upload your broker-generated Tax P&L report instead.'
    );
  }

  // 2. CSV SOT header inspection
  if (category === 'UNCLASSIFIED' && isCsv && input.textContent) {
    const headers = getCsvHeaderLine(input.textContent);
    if (headers.includes('tt_buy_rate') || (headers.includes('date') && headers.includes('currency') && headers.includes('rate'))) {
      category = 'SOT_SBI_TTBR_USD_CSV';
      sotValidation = validateSbiTtbrContent(input.textContent);
      confidence = sotValidation.valid ? 'exact' : 'parsed_review';
      if (!sotValidation.valid) {
        warnings.push(`SOT CSV validation failed: ${sotValidation.error}`);
      }
    } else if (headers.includes('close_usd') || (headers.includes('ticker') && headers.includes('currency'))) {
      category = 'SOT_US_STOCK_PRICES_CSV';
      sotValidation = validateStockPricesContent(input.textContent);
      confidence = sotValidation.valid ? 'exact' : 'parsed_review';
      if (!sotValidation.valid) {
        warnings.push(`SOT CSV validation failed: ${sotValidation.error}`);
      }
    }
  }

  // 3. JSON structure inspection
  if (category === 'UNCLASSIFIED' && isJson && input.textContent) {
    const jsonCat = detectJsonCategory(input.textContent);
    if (jsonCat) {
      category = jsonCat;
      confidence = 'parsed_high';
    }
  }

  // 4. Filename heuristics fallback
  if (category === 'UNCLASSIFIED') {
    if (/ttbr|sbi_fx|sbi_rate/.test(lowerName)) {
      category = 'SOT_SBI_TTBR_USD_CSV';
      confidence = 'parsed_high';
      if (isCsv && input.textContent) {
        sotValidation = validateSbiTtbrContent(input.textContent);
        if (!sotValidation.valid) warnings.push(`SOT CSV validation failed: ${sotValidation.error}`);
      }
    } else if (/stock_price|us_price|ticker_price/.test(lowerName)) {
      category = 'SOT_US_STOCK_PRICES_CSV';
      confidence = 'parsed_high';
      if (isCsv && input.textContent) {
        sotValidation = validateStockPricesContent(input.textContent);
        if (!sotValidation.valid) warnings.push(`SOT CSV validation failed: ${sotValidation.error}`);
      }
    } else if (/26as|form_26as|form-26as/.test(lowerName)) {
      category = 'FORM_26AS';
      confidence = 'parsed_high';
    } else if (/form16|form_16|form-16|traces/.test(lowerName)) {
      category = 'FORM_16';
      confidence = 'parsed_high';
    } else if (/mfcentral|cams|kfintech|karvy|\bcas\b/.test(lowerName)) {
      category = 'MFCENTRAL_STATEMENT';
      confidence = 'parsed_high';
    } else if (/taxpnl|tax_pnl|tax-pnl|tax_pl|zerodha|groww|upstox|capital_gain/.test(lowerName)) {
      category = 'BROKER_TAX_PNL';
      confidence = 'parsed_high';
    } else if (/etrade|e_trade|e-trade|morgan/.test(lowerName)) {
      category = 'US_BROKER_ETRADE';
      confidence = 'parsed_high';
    } else if (/schwab/.test(lowerName)) {
      category = 'US_BROKER_SCHWAB';
      confidence = 'parsed_high';
    } else if (/vested/.test(lowerName)) {
      category = 'US_BROKER_VESTED';
      confidence = 'parsed_high';
    } else if (/prior_itr|last_year_itr|cfl|ay_2025|ay2025|ay_2024/.test(lowerName)) {
      category = 'PRIOR_YEAR_ITR_JSON';
      confidence = 'parsed_high';
    } else if (/itr2|itr-2|itr_2|preview/.test(lowerName)) {
      category = 'DRAFT_ITR2_PREVIEW';
      confidence = 'parsed_high';
    } else if (/\bais\b|ais[_-]/.test(lowerName)) {
      category = 'AIS_JSON';
      confidence = 'parsed_high';
    } else if (/\btis\b|tis[_-]/.test(lowerName)) {
      category = 'TIS_JSON';
      confidence = 'parsed_high';
    } else if (/bank|interest|dividend|fd_statement|savings/.test(lowerName)) {
      category = 'BANK_INTEREST_DIVIDEND';
      confidence = 'parsed_high';
    } else if (/hra|rent/.test(lowerName)) {
      category = 'HRA_RENT_SUMMARY';
      confidence = 'parsed_high';
    } else {
      category = 'UNCLASSIFIED';
      confidence = 'manual';
      warnings.push('Could not auto-detect file type — please choose the category manually.');
    }
  }

  return {
    doc_id: formatDocId(input.sequenceNumber),
    file_name: input.fileName,
    file_size_bytes: input.fileSizeBytes,
    sha256: input.sha256,
    category,
    auto_detected_category: category,
    confidence,
    sot_validation: sotValidation,
    warnings,
    added_at: input.addedAt ?? new Date().toISOString(),
  };
}

export interface NegativeDeclaration {
  toggleId: Gate1ToggleId;
  title: string;
  statement: string;
}

export interface ChecklistItem {
  category: DocumentCategory;
  label: string;
  required: boolean;
  isSot: boolean;
  minCount: number;
  actualCount: number;
  invalidCount: number;
  status: 'PRESENT' | 'MISSING' | 'INVALID';
  downloadGuide: string;
}

export interface Gate1HardStop {
  code: 'RAW_TRADEBOOK' | 'INVALID_SOT_CSV' | 'NO_US_BROKER_SELECTED';
  docId?: DocId;
  message: string;
}

export interface Gate1SignOff {
  gate: 'GATE_1';
  assessment_year: 'AY_2026_27';
  task_mode: TaskMode;
  document_count: number;
  negative_declarations_count: number;
  document_index_sha256: string;
}

export type Gate1Status =
  | 'LOCKED_BY_GATE_0'
  | 'INCOMPLETE_TOGGLES'
  | 'HARD_STOP'
  | 'MISSING_DOCUMENTS'
  | 'READY';

export interface Gate1Evaluation {
  status: Gate1Status;
  answeredTogglesCount: number;
  totalTogglesCount: number;
  negativeDeclarations: NegativeDeclaration[];
  checklist: ChecklistItem[];
  missingRequired: ChecklistItem[];
  hardStops: Gate1HardStop[];
  unclassifiedCount: number;
  signOff: Gate1SignOff | null;
}

const US_BROKER_CATEGORY_MAP: Record<SupportedUsBroker, DocumentCategory> = {
  ETRADE: 'US_BROKER_ETRADE',
  CHARLES_SCHWAB: 'US_BROKER_SCHWAB',
  VESTED: 'US_BROKER_VESTED',
};

export function evaluateGate1(input: {
  gate0SignOff: Gate0SignOff | null;
  taskMode: TaskMode;
  selection: Gate1StreamSelection;
  documents: IndexedDocument[];
}): Gate1Evaluation {
  const { gate0SignOff, taskMode, selection, documents } = input;
  const { toggles, us_brokers } = selection;

  const negativeDeclarations: NegativeDeclaration[] = [];
  let answeredTogglesCount = 0;

  for (const meta of GATE_1_TOGGLES) {
    const val = toggles[meta.id];
    if (val !== null && val !== undefined) {
      answeredTogglesCount += 1;
      if (val === 'no') {
        negativeDeclarations.push({
          toggleId: meta.id,
          title: meta.title,
          statement: meta.negativeDeclarationText,
        });
      }
    }
  }

  const makeItem = (category: DocumentCategory, required: boolean, minCount = 1, isSot = false): ChecklistItem => {
    const matching = documents.filter((d) => d.category === category);
    const invalidCount = isSot
      ? matching.filter((d) => d.sot_validation && !d.sot_validation.valid).length
      : 0;
    const validCount = matching.length - invalidCount;

    let status: 'PRESENT' | 'MISSING' | 'INVALID';
    if (invalidCount > 0) {
      status = 'INVALID';
    } else if (validCount >= minCount) {
      status = 'PRESENT';
    } else {
      status = 'MISSING';
    }

    return {
      category,
      label: DOCUMENT_CATEGORY_LABELS[category],
      required,
      isSot,
      minCount,
      actualCount: validCount,
      invalidCount,
      status,
      downloadGuide: DOCUMENT_DOWNLOAD_GUIDES[category],
    };
  };

  const checklist: ChecklistItem[] = [
    makeItem('AIS_JSON', true, 1),
    makeItem('FORM_16', true, toggles.has_multiple_employers === 'yes' ? 2 : 1),
    makeItem('FORM_26AS', false, 1),
    makeItem('TIS_JSON', false, 1),
  ];

  if (toggles.has_bank_interest_or_dividends === 'yes') {
    checklist.push(makeItem('BANK_INTEREST_DIVIDEND', true, 1));
  }
  if (toggles.claiming_hra_old_regime === 'yes') {
    checklist.push(makeItem('HRA_RENT_SUMMARY', false, 1));
  }
  if (toggles.has_indian_listed_equities === 'yes') {
    checklist.push(makeItem('BROKER_TAX_PNL', true, 1));
  }
  if (toggles.has_indian_mutual_funds === 'yes') {
    checklist.push(makeItem('MFCENTRAL_STATEMENT', true, 1));
  }
  if (toggles.has_prior_year_capital_losses === 'yes') {
    checklist.push(makeItem('PRIOR_YEAR_ITR_JSON', true, 1));
  }
  if (toggles.has_us_equity === 'yes') {
    for (const broker of us_brokers) {
      checklist.push(makeItem(US_BROKER_CATEGORY_MAP[broker], true, 1));
    }
    checklist.push(makeItem('SOT_SBI_TTBR_USD_CSV', true, 1, true));
    checklist.push(makeItem('SOT_US_STOCK_PRICES_CSV', true, 1, true));
  }
  if (taskMode === 'REVIEW_PREVIEW') {
    checklist.push(makeItem('DRAFT_ITR2_PREVIEW', true, 1));
  }

  const hardStops: Gate1HardStop[] = [];
  for (const doc of documents) {
    if (doc.category === 'RAW_TRADEBOOK_REJECTED') {
      hardStops.push({
        code: 'RAW_TRADEBOOK',
        docId: doc.doc_id,
        message: `${doc.doc_id} (${doc.file_name}) looks like a raw tradebook or contract note. Remove it and upload your broker-generated Tax P&L report instead.`,
      });
    }
    if (
      (doc.category === 'SOT_SBI_TTBR_USD_CSV' || doc.category === 'SOT_US_STOCK_PRICES_CSV') &&
      doc.sot_validation &&
      !doc.sot_validation.valid
    ) {
      hardStops.push({
        code: 'INVALID_SOT_CSV',
        docId: doc.doc_id,
        message: `${doc.doc_id} (${doc.file_name}) failed SOT CSV validation: ${doc.sot_validation.error ?? 'invalid format'}`,
      });
    }
  }

  if (toggles.has_us_equity === 'yes' && us_brokers.length === 0) {
    hardStops.push({
      code: 'NO_US_BROKER_SELECTED',
      message:
        'US equity is marked Yes — please select at least one supported platform (E*TRADE, Charles Schwab, or Vested).',
    });
  }

  const missingRequired = checklist.filter((item) => item.required && item.status !== 'PRESENT');
  const unclassifiedCount = documents.filter((d) => d.category === 'UNCLASSIFIED').length;

  let status: Gate1Status;
  if (!gate0SignOff) {
    status = 'LOCKED_BY_GATE_0';
  } else if (hardStops.length > 0) {
    status = 'HARD_STOP';
  } else if (answeredTogglesCount < GATE_1_TOGGLES.length) {
    status = 'INCOMPLETE_TOGGLES';
  } else if (missingRequired.length > 0) {
    status = 'MISSING_DOCUMENTS';
  } else {
    status = 'READY';
  }

  let signOff: Gate1SignOff | null = null;
  if (status === 'READY' && gate0SignOff) {
    const canonical = JSON.stringify({
      gate0_sha256: gate0SignOff.answers_sha256,
      task_mode: taskMode,
      selection,
      documents: documents.map((d) => [d.doc_id, d.category, d.sha256]).sort(),
    });
    signOff = {
      gate: 'GATE_1',
      assessment_year: 'AY_2026_27',
      task_mode: taskMode,
      document_count: documents.length,
      negative_declarations_count: negativeDeclarations.length,
      document_index_sha256: sha256Hex(canonical),
    };
  }

  return {
    status,
    answeredTogglesCount,
    totalTogglesCount: GATE_1_TOGGLES.length,
    negativeDeclarations,
    checklist,
    missingRequired,
    hardStops,
    unclassifiedCount,
    signOff,
  };
}

export const Gate1CachedSelectionSchema = z.object({
  version: z.literal(1),
  assessment_year: AssessmentYearSchema,
  saved_at: z.string().min(1),
  selection: Gate1StreamSelectionSchema,
});
export type Gate1CachedSelection = z.infer<typeof Gate1CachedSelectionSchema>;

export function parseCachedGate1Selection(rawJson: string): Gate1CachedSelection | null {
  try {
    const parsed: unknown = JSON.parse(rawJson);
    const result = Gate1CachedSelectionSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}
