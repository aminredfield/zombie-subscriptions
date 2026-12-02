/**
 * headerRow.ts — find the statement table's header row, guess its columns, and
 * read the account currency from the header block above it.
 *
 * Everything above the header row (bank name, owner, passport, birth date,
 * account number) is the header block. It is read here only for the currency
 * and is dropped by the caller: it never reaches the parser, the UI or a file.
 */
import type { ColumnMap } from '../parser/types.js';

/** Words that appear in statement table headers (lower case, matched as substrings). */
const HEADER_WORDS: readonly string[] = [
  'date', 'дата', 'sana', 'time', 'время', 'vaqt',
  'amount', 'сумма', 'summa', 'sum',
  'description', 'описание', 'назначение', 'details', 'детали', 'narrative', 'memo', 'merchant', 'tavsif',
  'document', 'документ', 'номер', '№',
  'debit', 'credit', 'дебет', 'кредит', 'приход', 'расход', 'списание', 'зачисление',
  'currency', 'валюта', 'valyuta', 'balance', 'остаток', 'type', 'тип',
];

const DATE_CELL = /^\s*(\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}[./]\d{2,4})\b/;
const AMOUNT_CELL = /^\s*[-+(]?[\d\s\u00a0.,]*\d[\d\s\u00a0.,]*\)?\s*$/;

const norm = (s: string): string => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** True when a cell holds a date like 2026-01-15, 15.01.2026 or 15/01/2026 (a time may follow). */
export function isDateCell(cell: string): boolean {
  return DATE_CELL.test(cell);
}

/** True for a plain number cell such as "69599.00" or "1 234,50". */
export function isAmountCell(cell: string): boolean {
  return AMOUNT_CELL.test(cell);
}

/**
 * A header row: at least two cells contain header words, and no cell is a date
 * or a number (which a data row or a header-block line like "Birth date:
 * 1990-01-01" would have).
 */
export function isHeaderRow(cells: readonly string[]): boolean {
  const filled = cells.map(norm).filter((c) => c !== '');
  if (filled.length < 2) return false;
  // Headers hold words, never values: a date, a number, or any run of 4+ digits (a year, an account).
  if (filled.some((c) => isDateCell(c) || isAmountCell(c) || /\d{4}/.test(c))) return false;
  const hits = filled.filter((c) => HEADER_WORDS.some((w) => c.includes(w))).length;
  return hits >= 2;
}

/** Index of the first header row, or -1. */
export function findHeaderRow(grid: readonly (readonly string[])[]): number {
  return grid.findIndex((row) => isHeaderRow(row));
}

/** True when `row` repeats the header (a running head on a later page). */
export function isRepeatedHeader(row: readonly string[], header: readonly string[]): boolean {
  const a = row.map(norm).filter(Boolean).join('|');
  const b = header.map(norm).filter(Boolean).join('|');
  return a !== '' && a === b;
}

function dateScore(cell: string): number {
  const c = norm(cell);
  if (!/(date|дата|sana)/.test(c)) return 0;
  if (/(документ|document|value|валют)/.test(c)) return 1;
  if (/(врем|time|операц|transaction|booking|posted|vaqt)/.test(c)) return 4;
  if (/^(date|дата|sana)$/.test(c)) return 3;
  return 2;
}

function firstIndex(header: readonly string[], re: RegExp, exclude?: RegExp): number | undefined {
  const i = header.findIndex((h) => re.test(norm(h)) && !(exclude?.test(norm(h)) ?? false));
  return i === -1 ? undefined : i;
}

/**
 * The columns when they are clear from the header; null otherwise (then the
 * existing column-mapping dialog asks).
 */
export function guessColumnMap(header: readonly string[]): ColumnMap | null {
  let date = -1;
  let best = 0;
  header.forEach((h, i) => {
    const s = dateScore(h);
    if (s > best) {
      best = s;
      date = i;
    }
  });
  const description = firstIndex(header, /(назначение|описание|description|details|детали|narrative|memo|merchant|tavsif|комментар|comment)/);
  const amount = firstIndex(header, /(сумма|amount|summa|^sum$)/, /(валют|currency)/);
  const debit = firstIndex(header, /(дебет|debit|расход|списание|withdrawal|money out)/);
  const credit = firstIndex(header, /(кредит|credit|приход|зачисление|deposit|money in)/);
  const currency = firstIndex(header, /(валюта|currency|ccy|valyuta)/);
  if (date < 0 || description === undefined) return null;
  const map: ColumnMap = { date, description };
  if (amount !== undefined) map.amount = amount;
  else if (debit !== undefined && credit !== undefined) {
    map.debit = debit;
    map.credit = credit;
  } else return null;
  if (currency !== undefined) map.currency = currency;
  return map;
}

/** ISO 4217 codes common on statements. Kept short so words like "LLC" never match. */
export const ISO_CODES: ReadonlySet<string> = new Set([
  'UZS', 'RUB', 'USD', 'EUR', 'GBP', 'KZT', 'KGS', 'TJS', 'AZN', 'GEL', 'AMD', 'BYN', 'UAH', 'TRY',
  'CNY', 'JPY', 'CHF', 'CAD', 'AUD', 'AED', 'INR', 'PLN', 'CZK', 'SEK', 'NOK', 'DKK',
]);

/** Currency words written out in a header block. */
const CURRENCY_WORDS: ReadonlyArray<readonly [RegExp, string]> = [
  // \b does not see Cyrillic letters, so word edges are written with \p{L} look-arounds.
  [/(?<!\p{L})сум(?!\p{L})|(?<!\p{L})so['’`]?m(?!\p{L})/iu, 'UZS'],
  [/(?<!\p{L})руб/iu, 'RUB'],
  [/(?<!\p{L})тенге(?!\p{L})/iu, 'KZT'],
];

/** The account currency named in the header block, or ''. */
export function currencyFromBlock(lines: readonly string[]): string {
  const text = lines.join('\n');
  const labelled = /(?:валюта|currency|valyuta)[^A-Za-z\n]{0,6}([A-Z]{3})\b/i.exec(text)?.[1]?.toUpperCase();
  if (labelled && ISO_CODES.has(labelled)) return labelled;
  for (const m of text.matchAll(/\b([A-Z]{3})\b/g)) {
    const code = m[1] ?? '';
    if (ISO_CODES.has(code)) return code;
  }
  for (const [re, code] of CURRENCY_WORDS) if (re.test(text)) return code;
  return '';
}
