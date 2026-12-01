/**
 * normaliseDescriptor.ts
 * Clean up raw bank statement merchant descriptors.
 *
 * Real processor prefixes (PAYPAL, SQ) appear here as code-level string
 * literals for stripping — not in the UI or demo data.
 */

/** Known processor prefixes to strip (case-insensitive). */
const PROCESSOR_PREFIXES: readonly string[] = [
  'PAYPAL *',
  'PAYPL *',
  'SQ *',
  'PP *',
  'TST *',
];

/**
 * ISO 3166-1 alpha-2 country codes that commonly appear as trailing
 * tokens in bank statement descriptors.
 * Kept intentionally short — only unambiguous 2-letter codes.
 */
const COUNTRY_CODES = new Set<string>([
  'AD', 'AE', 'AF', 'AG', 'AL', 'AM', 'AO', 'AR', 'AT', 'AU',
  'AZ', 'BA', 'BB', 'BD', 'BE', 'BF', 'BG', 'BH', 'BI', 'BJ',
  'BN', 'BO', 'BR', 'BS', 'BT', 'BW', 'BY', 'BZ', 'CA', 'CD',
  'CF', 'CG', 'CH', 'CI', 'CL', 'CM', 'CN', 'CO', 'CR', 'CU',
  'CV', 'CY', 'CZ', 'DE', 'DJ', 'DK', 'DM', 'DO', 'DZ', 'EC',
  'EE', 'EG', 'ER', 'ES', 'ET', 'FI', 'FJ', 'FM', 'FR', 'GA',
  'GB', 'GD', 'GE', 'GH', 'GM', 'GN', 'GQ', 'GR', 'GT', 'GW',
  'GY', 'HN', 'HR', 'HT', 'HU', 'ID', 'IE', 'IL', 'IN', 'IQ',
  'IR', 'IS', 'IT', 'JM', 'JO', 'JP', 'KE', 'KG', 'KH', 'KI',
  'KM', 'KN', 'KP', 'KR', 'KW', 'KZ', 'LA', 'LB', 'LC', 'LI',
  'LK', 'LR', 'LS', 'LT', 'LU', 'LV', 'LY', 'MA', 'MC', 'MD',
  'ME', 'MG', 'MH', 'MK', 'ML', 'MM', 'MN', 'MR', 'MT', 'MU',
  'MV', 'MW', 'MX', 'MY', 'MZ', 'NA', 'NE', 'NG', 'NI', 'NL',
  'NO', 'NP', 'NR', 'NZ', 'OM', 'PA', 'PE', 'PG', 'PH', 'PK',
  'PL', 'PT', 'PW', 'PY', 'QA', 'RO', 'RS', 'RU', 'RW', 'SA',
  'SB', 'SC', 'SD', 'SE', 'SG', 'SI', 'SK', 'SL', 'SM', 'SN',
  'SO', 'SR', 'SS', 'ST', 'SV', 'SY', 'SZ', 'TD', 'TG', 'TH',
  'TJ', 'TL', 'TM', 'TN', 'TO', 'TR', 'TT', 'TV', 'TZ', 'UA',
  'UG', 'US', 'UY', 'UZ', 'VA', 'VC', 'VE', 'VN', 'VU', 'WS',
  'YE', 'ZA', 'ZM', 'ZW',
]);

/**
 * City abbreviations that commonly appear as trailing tokens.
 * Only unambiguous city-name tokens that are not plausible merchant words.
 */
const CITY_TOKENS = new Set<string>([
  'LONDON', 'PARIS', 'BERLIN', 'MOSCOW', 'DUBAI', 'TOKYO',
  'SYDNEY', 'TORONTO', 'MADRID', 'ROME', 'AMSTERDAM', 'BRUSSELS',
  'VIENNA', 'ZURICH', 'OSLO', 'STOCKHOLM', 'HELSINKI', 'WARSAW',
  'BUDAPEST', 'PRAGUE', 'LISBON', 'ATHENS', 'DUBLIN',
]);

/** Small words kept lowercase inside a title-cased string (unless first). */
const SMALL_WORDS = new Set<string>(['and', 'of', 'the', 'in', 'at', 'by', 'for', 'to']);

function titleCase(s: string): string {
  return s
    .split(' ')
    .map((word, i) => {
      const lower = word.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(' ');
}

/**
 * Normalise a raw bank statement descriptor by stripping processor
 * prefixes, trailing reference numbers, and city/country suffixes,
 * then collapsing whitespace and title-casing the result.
 *
 * This function is idempotent: normalising twice equals normalising once.
 */
export function normaliseDescriptor(raw: string): string {
  if (!raw) return '';

  let s = raw;

  // 1. Strip processor prefixes (case-insensitive)
  for (const prefix of PROCESSOR_PREFIXES) {
    const re = new RegExp('^' + prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    s = s.replace(re, '');
  }

  // 2. Strip trailing reference numbers (6+ digit sequences)
  s = s.replace(/\s*\b\d{6,}\b\s*$/, '');

  // 3. Strip trailing country code — only when:
  //    (a) the descriptor has at least 3 tokens, OR
  //    (b) the token before the country code is a known city token.
  //    This prevents "HOLLOW TV" (TV = Tuvalu) from becoming "Hollow".
  const tokens = s.trim().split(/\s+/);
  if (tokens.length > 1) {
    const last = tokens[tokens.length - 1] ?? '';
    const secondLast = tokens.length >= 2 ? (tokens[tokens.length - 2] ?? '').toUpperCase() : '';
    const lastIsCountry = /^[A-Z]{2}$/.test(last) && COUNTRY_CODES.has(last);
    const precedingIsCity = CITY_TOKENS.has(secondLast);
    if (lastIsCountry && (tokens.length >= 3 || precedingIsCity)) {
      tokens.pop();
      s = tokens.join(' ');
    }
  }

  // 4. Strip trailing city token
  const tokens2 = s.trim().split(/\s+/);
  if (tokens2.length > 1) {
    const last2 = tokens2[tokens2.length - 1].toUpperCase();
    if (CITY_TOKENS.has(last2)) {
      tokens2.pop();
      s = tokens2.join(' ');
    }
  }

  // 5. Collapse whitespace and trim
  s = s.replace(/\s+/g, ' ').trim();

  // 6. Title-case
  return titleCase(s);
}
