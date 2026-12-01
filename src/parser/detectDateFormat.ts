/**
 * detectDateFormat.ts
 * Identify the date format used across a file's date column.
 */

import type { DateFormat, NeedsDateFormatChoice } from './types.js';

const MONTH_NAMES: readonly string[] = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const MONTH_ABBR: readonly string[] = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/** Strip a trailing time component: " HH:MM" or " HH:MM:SS" etc. */
function stripTime(raw: string): string {
  return raw.replace(/\s+\d{1,2}:\d{2}(:\d{2})?(\s*[APap][Mm])?$/, '').trim();
}

function parseMonthAbbr(abbr: string): number {
  const idx = MONTH_ABBR.findIndex(
    (m) => m.toLowerCase() === abbr.toLowerCase().slice(0, 3),
  );
  return idx + 1; // 1-based; 0 if not found
}

function formatDayFirst(raw: string): string {
  const [d, m, y] = raw.split('/').map(Number);
  if (!d || !m || !y) return raw;
  const monthName = MONTH_NAMES[(m - 1)] ?? '';
  return `${d} ${monthName} ${y}`;
}

function formatMonthFirst(raw: string): string {
  const [m, d, y] = raw.split('/').map(Number);
  if (!m || !d || !y) return raw;
  const monthName = MONTH_NAMES[(m - 1)] ?? '';
  return `${d} ${monthName} ${y}`;
}

/**
 * Detect the date format from a sample of raw date strings.
 * Strips trailing time components before matching.
 *
 * Returns the detected DateFormat, or NeedsDateFormatChoice when
 * the slash-separated format is fully ambiguous.
 */
export function detectDateFormat(
  samples: string[],
): DateFormat | NeedsDateFormatChoice {
  if (samples.length === 0) return 'YYYY-MM-DD';

  const stripped = samples.map(stripTime).filter((s) => s.length > 0);

  // 1. YYYY-MM-DD
  if (stripped.some((s) => /^\d{4}-\d{2}-\d{2}/.test(s))) return 'YYYY-MM-DD';

  // 2. DD.MM.YYYY
  if (stripped.some((s) => /^\d{1,2}\.\d{1,2}\.\d{4}/.test(s))) return 'DD.MM.YYYY';

  // 3. D MMM YYYY
  if (stripped.some((s) => /^\d{1,2}\s+[A-Za-z]{3}/.test(s))) {
    // validate that the alpha part is a known month abbreviation
    const slashSamples = stripped.filter((s) => /^\d{1,2}\s+[A-Za-z]{3}/.test(s));
    if (slashSamples.length > 0) {
      const parts = slashSamples[0].split(/\s+/);
      if (parseMonthAbbr(parts[1] ?? '') > 0) return 'D MMM YYYY';
    }
  }

  // 4. Slash-separated
  const slashSamples = stripped.filter((s) => /^\d{1,2}\/\d{1,2}\/\d{4}/.test(s));
  if (slashSamples.length > 0) {
    for (const s of slashSamples) {
      const parts = s.split('/');
      const first = parseInt(parts[0] ?? '0', 10);
      const second = parseInt(parts[1] ?? '0', 10);
      if (first > 12) return 'DD/MM/YYYY';
      if (second > 12) return 'MM/DD/YYYY';
    }
    // All positions ≤ 12 → ambiguous
    const example = slashSamples[0];
    return {
      kind: 'NeedsDateFormatChoice',
      exampleRaw: example,
      exampleAsDayFirst: formatDayFirst(example),
      exampleAsMonthFirst: formatMonthFirst(example),
    };
  }

  // Default fallback
  return 'YYYY-MM-DD';
}

/**
 * Convert a raw date string to ISO "YYYY-MM-DD" given a known format.
 * Returns null if parsing fails.
 */
export function parseDateToIso(raw: string, format: DateFormat): string | null {
  const s = stripTime(raw);
  if (!s) return null;

  if (format === 'YYYY-MM-DD') {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!m) return null;
    return `${m[1]}-${m[2]}-${m[3]}`;
  }

  if (format === 'DD.MM.YYYY') {
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})/.exec(s);
    if (!m) return null;
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }

  if (format === 'DD/MM/YYYY') {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
    if (!m) return null;
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }

  if (format === 'MM/DD/YYYY') {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
    if (!m) return null;
    return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  }

  if (format === 'D MMM YYYY') {
    const m = /^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})/.exec(s);
    if (!m) return null;
    const mo = parseMonthAbbr(m[2] ?? '');
    if (mo === 0) return null;
    return `${m[3]}-${String(mo).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }

  return null;
}
