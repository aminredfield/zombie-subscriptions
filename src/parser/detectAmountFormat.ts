/**
 * detectAmountFormat.ts
 * Detect the decimal separator used for amounts in a file.
 * Decision is made once per file from ALL amount-bearing values, not per value.
 */

import type { DecimalSeparator } from './types.js';

/**
 * Strip currency symbols, ISO codes, and locale-specific currency words
 * from an amount string.
 *
 * Real processor/currency names appear here as string literals for stripping —
 * they are code, not UI text.
 */
export function stripCurrencyMarkings(raw: string): string {
  let s = raw;

  // Strip common symbols (including rouble ₽ and tenge ₸)
  s = s.replace(/[$€£¥₽₸]/g, '');

  // Strip locale words (case-insensitive): руб., руб, сум, so'm
  // Note: so'm contains an apostrophe; handle before the apostrophe-thousands-strip.
  s = s.replace(/so'm/gi, '');
  s = s.replace(/руб\./gi, '');
  s = s.replace(/руб/gi, '');
  s = s.replace(/сум/gi, '');

  // Strip trailing ISO code (3 uppercase letters, optionally surrounded by spaces)
  s = s.replace(/\s*\b[A-Z]{3}\b\s*$/, '');
  // Strip leading ISO code
  s = s.replace(/^\s*\b[A-Z]{3}\b\s*/, '');

  return s.trim();
}

/**
 * Classify a single cleaned amount value:
 * - 'point'   → last separator is '.', followed by 1–2 digits (decimal vote)
 * - 'comma'   → last separator is ',', followed by 1–2 digits (decimal vote)
 * - 'both'    → value contains both '.' and ',' → last one wins as decimal
 * - 'neither' → no separator found
 *
 * A separator followed by exactly 3 digits is a thousands hint, not a decimal vote.
 */
function classifyValue(cleaned: string): 'point' | 'comma' | 'both' | 'neither' {
  const s = cleaned.replace(/^-/, '').trim();
  const hasPoint = s.includes('.');
  const hasComma = s.includes(',');

  if (hasPoint && hasComma) return 'both';

  if (hasPoint) {
    // Find last '.' and check how many digits follow
    const idx = s.lastIndexOf('.');
    const after = s.slice(idx + 1).replace(/\D/g, '');
    return after.length <= 2 ? 'point' : 'neither';
  }

  if (hasComma) {
    const idx = s.lastIndexOf(',');
    const after = s.slice(idx + 1).replace(/\D/g, '');
    return after.length <= 2 ? 'comma' : 'neither';
  }

  return 'neither';
}

/**
 * Detect the decimal separator for a CSV file by examining all amount values.
 * Uses majority voting across all samples; defaults to '.' when inconclusive.
 */
export function detectAmountFormat(samples: string[]): { decimalSep: DecimalSeparator } {
  let pointVotes = 0;
  let commaVotes = 0;

  for (const raw of samples) {
    if (!raw || !raw.trim()) continue;
    // Strip parentheses negatives before cleaning
    const noParens = raw.trim().replace(/^\((.+)\)$/, '-$1');
    const cleaned = stripCurrencyMarkings(noParens).trim();
    if (!cleaned) continue;

    const cls = classifyValue(cleaned);
    if (cls === 'point') { pointVotes++; }
    else if (cls === 'comma') { commaVotes++; }
    else if (cls === 'both') {
      // Last separator wins
      const s = cleaned.replace(/^-/, '');
      const lastDot = s.lastIndexOf('.');
      const lastComma = s.lastIndexOf(',');
      if (lastDot > lastComma) pointVotes++;
      else commaVotes++;
    }
  }

  if (commaVotes > pointVotes) return { decimalSep: ',' };
  return { decimalSep: '.' };
}

/** Strict number pattern after full cleanup: optional minus, digits, optional decimal. */
const STRICT_NUMBER = /^-?\d+(\.\d+)?$/;

/**
 * Parse a raw amount string to an integer in minor units.
 * Returns NaN if the value does not match a strict number pattern after cleanup.
 *
 * @param raw        - Raw amount string (may contain currency symbols).
 * @param decimalSep - File-level decimal separator.
 * @param negate     - Whether to negate the result (used for debit columns).
 */
export function parseAmountToMinorUnits(
  raw: string,
  decimalSep: DecimalSeparator,
  negate: boolean,
): number {
  if (!raw || !raw.trim()) return NaN;

  // Handle accounting parentheses: (12.99) → -12.99
  let s = raw.trim();
  const parenNeg = /^\((.+)\)$/.exec(s);
  if (parenNeg) s = `-${parenNeg[1]}`;

  s = stripCurrencyMarkings(s).trim();
  if (!s) return NaN;

  // Track leading minus
  const isNegative = s.startsWith('-');
  if (isNegative) s = s.slice(1).trim();

  // Thousands separator is whichever of '.' / ',' is NOT the decimal separator
  const thousandsSep = decimalSep === '.' ? ',' : '.';

  // Strip all thousands-separator variants
  s = s.split(thousandsSep).join('');
  s = s.split('\u00A0').join(''); // non-breaking space (U+00A0)
  s = s.split(' ').join('');      // regular space
  s = s.split("'").join('');      // apostrophe (must come after so'm strip)

  // Replace comma decimal with dot
  if (decimalSep === ',') {
    s = s.replace(',', '.');
  }

  // Strict validation: must be digits with optional single decimal point
  if (!STRICT_NUMBER.test(s)) return NaN;

  const value = parseFloat(s);
  if (isNaN(value)) return NaN;

  const minor = Math.round(value * 100);
  const signed = isNegative ? -minor : minor;
  return negate ? -signed : signed;
}
