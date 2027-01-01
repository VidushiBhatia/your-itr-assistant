export interface RedactionSummaryItem {
  category: string;
  token: string;
}

export interface RedactionResult {
  redacted: unknown;
  redactedJson: string;
  replacementCount: number;
  tokenMapSummary: RedactionSummaryItem[];
  extractedSecrets: string[];
}

export interface LeakFinding {
  category: string;
  preview: string;
}

export interface LeakCheckResult {
  safe: boolean;
  findings: LeakFinding[];
}

const KEY_CATEGORY_MAP = new Map<string, string>([
  ['pan', 'PAN'],
  ['aadhaar', 'AADHAAR'],
  ['aadhar', 'AADHAAR'],
  ['name', 'NAME'],
  ['fullname', 'NAME'],
  ['fathername', 'NAME'],
  ['dob', 'DOB'],
  ['dateofbirth', 'DOB'],
  ['email', 'EMAIL'],
  ['phone', 'PHONE'],
  ['mobile', 'PHONE'],
  ['address', 'ADDRESS'],
  ['pincode', 'PINCODE'],
  ['accountnumber', 'ACCOUNT'],
  ['bankaccount', 'ACCOUNT'],
  ['demataccount', 'DEMAT'],
  ['dpid', 'DEMAT'],
  ['clientid', 'CLIENT_ID'],
  ['ifsc', 'IFSC'],
  ['swift', 'SWIFT'],
  ['passport', 'PASSPORT'],
  ['tan', 'TAN'],
  ['employername', 'EMPLOYER'],
  ['landlordpan', 'LANDLORD_PAN'],
  ['landlordaddress', 'LANDLORD_ADDRESS'],
  ['landlordname', 'LANDLORD_NAME'],
  ['policynumber', 'POLICY_NUMBER'],
  ['insurername', 'INSURER_NAME'],
  ['doneepan', 'DONEE_PAN'],
  ['arn', 'ARN'],
  ['form10bearn', 'ARN'],
  ['brokeraccountid', 'BROKER_ACCOUNT'],
  ['brokeraccountnumber', 'BROKER_ACCOUNT'],
]);

const PATTERN_RULES: Array<{ category: string; regex: RegExp; token: string }> = [
  { category: 'PAN', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, token: '[PAN_REDACTED]' },
  { category: 'TAN', regex: /\b[A-Z]{4}[0-9]{5}[A-Z]\b/g, token: '[TAN_REDACTED]' },
  { category: 'AADHAAR', regex: /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g, token: '[AADHAAR_REDACTED]' },
  { category: 'IFSC', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g, token: '[IFSC_REDACTED]' },
  { category: 'EMAIL', regex: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, token: '[EMAIL_REDACTED]' },
  { category: 'PHONE', regex: /(?:\+91[\s-]?)[6-9]\d{9}\b/g, token: '[PHONE_REDACTED]' },
];

function normalizeKey(key: string): string {
  return key.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function maskPreview(value: string): string {
  if (value.length <= 4) return '****';
  return `${value.slice(0, 2)}***${value.slice(-2)}`;
}

export function redactFreeText(text: string): { redacted: string; replacementCount: number; extractedSecrets: string[] } {
  let redacted = text;
  let replacementCount = 0;
  const extractedSecrets: string[] = [];

  for (const rule of PATTERN_RULES) {
    redacted = redacted.replace(rule.regex, (match) => {
      replacementCount += 1;
      extractedSecrets.push(match);
      return rule.token;
    });
  }

  return { redacted, replacementCount, extractedSecrets };
}

export function redactPayload(input: unknown): RedactionResult {
  let replacementCount = 0;
  const tokenMapSummary: RedactionSummaryItem[] = [];
  const extractedSecrets = new Set<string>();
  const categoryCounters = new Map<string, number>();

  const nextToken = (category: string): string => {
    if (category === 'DOB') {
      return 'AGE_BAND_UNDER_60';
    }
    const next = (categoryCounters.get(category) ?? 0) + 1;
    categoryCounters.set(category, next);
    return `[${category}_${next}]`;
  };

  const recordSecret = (raw: unknown): void => {
    if (typeof raw === 'string') {
      const trimmed = raw.trim();
      if (trimmed.length >= 4) {
        extractedSecrets.add(trimmed);
      }
    } else if (typeof raw === 'number') {
      const asStr = String(raw).trim();
      if (asStr.length >= 4) {
        extractedSecrets.add(asStr);
      }
    }
  };

  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) {
      return node.map((item) => walk(item));
    }

    if (node !== null && typeof node === 'object') {
      const out: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
        const category = KEY_CATEGORY_MAP.get(normalizeKey(key));
        if (category && value !== null && value !== undefined && typeof value !== 'object') {
          const token = nextToken(category);
          recordSecret(value);
          out[key] = token;
          tokenMapSummary.push({ category, token });
          replacementCount += 1;
        } else {
          out[key] = walk(value);
        }
      }
      return out;
    }

    if (typeof node === 'string') {
      const result = redactFreeText(node);
      if (result.replacementCount > 0) {
        replacementCount += result.replacementCount;
        for (const secret of result.extractedSecrets) {
          extractedSecrets.add(secret);
        }
        tokenMapSummary.push({ category: 'TEXT_PATTERN', token: '[REDACTED]' });
      }
      return result.redacted;
    }

    return node;
  };

  const redacted = walk(input);
  return {
    redacted,
    redactedJson: JSON.stringify(redacted, null, 2),
    replacementCount,
    tokenMapSummary,
    extractedSecrets: Array.from(extractedSecrets),
  };
}

export function assertNoPiiLeak(serializedText: string, knownSecrets: string[] = []): LeakCheckResult {
  const findings: LeakFinding[] = [];

  for (const rule of PATTERN_RULES) {
    const freshRegex = new RegExp(rule.regex.source, rule.regex.flags);
    let match: RegExpExecArray | null = freshRegex.exec(serializedText);
    while (match !== null) {
      findings.push({
        category: rule.category,
        preview: maskPreview(match[0]),
      });
      match = freshRegex.exec(serializedText);
    }
  }

  const lowerText = serializedText.toLowerCase();
  for (const secret of knownSecrets) {
    const trimmed = secret.trim();
    if (trimmed.length >= 4 && lowerText.includes(trimmed.toLowerCase())) {
      findings.push({
        category: 'KNOWN_SECRET',
        preview: maskPreview(trimmed),
      });
    }
  }

  return {
    safe: findings.length === 0,
    findings,
  };
}
