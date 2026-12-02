/**
 * cells.ts — spreadsheet cell values as text: serial dates, number formats,
 * plain numbers. Pure.
 */

/** Built-in number formats that are dates or date-times (ECMA-376, 18.8.30). */
const BUILTIN_DATE_IDS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

/** True for a format code that shows a date: d, m, y or h outside quotes, escapes and [brackets]. */
export function isDateFormatCode(code: string): boolean {
  const bare = code
    .replace(/"[^"]*"/g, '')
    .replace(/\\./g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/_./g, '')
    .replace(/\*./g, '');
  if (/general/i.test(bare)) return false;
  return /[dmyh]/i.test(bare);
}

/** True when the number format id (with the workbook's custom formats) is a date. */
export function isDateFormat(numFmtId: number, custom: ReadonlyMap<number, string>): boolean {
  const code = custom.get(numFmtId);
  if (code !== undefined) return isDateFormatCode(code);
  return BUILTIN_DATE_IDS.has(numFmtId);
}

const DAY_MS = 86_400_000;

function iso(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/**
 * A serial date as YYYY-MM-DD, or null when it is not a real day.
 *
 * 1900 system: serial 1 is 1900-01-01. Lotus 1-2-3 treated 1900 as a leap year,
 * and Excel kept that: serial 60 is the day "1900-02-29" that never existed
 * (null here), so from serial 61 (1900-03-01) on every serial is one day ahead.
 * 1904 system (date1904="1" in workbook.xml): serial 0 is 1904-01-01.
 */
export function serialToIso(serial: number, date1904: boolean): string | null {
  if (!Number.isFinite(serial)) return null;
  const n = Math.floor(serial);
  if (date1904) return n >= 0 ? iso(Date.UTC(1904, 0, 1) + n * DAY_MS) : null;
  if (n < 1 || n === 60) return null;
  return n < 60 ? iso(Date.UTC(1899, 11, 31) + n * DAY_MS) : iso(Date.UTC(1899, 11, 30) + n * DAY_MS);
}

/** A stored number as plain decimal text: "69599", "1234.5". Floating-point noise is rounded off. */
export function numberText(raw: string): string {
  const n = Number(raw);
  if (!Number.isFinite(n)) return raw.trim();
  if (Number.isInteger(n)) return String(n);
  return String(Number(n.toFixed(10)));
}

/** "B12" → { col: 1, row: 11 } (zero-based), or null. */
export function cellRef(ref: string): { col: number; row: number } | null {
  const m = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!m) return null;
  let col = 0;
  for (const ch of (m[1] ?? '').toUpperCase()) col = col * 26 + (ch.charCodeAt(0) - 64);
  return { col: col - 1, row: Number(m[2]) - 1 };
}
