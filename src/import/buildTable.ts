/**
 * buildTable.ts — from a reader's grid to the statement table, and from the
 * table to CSV text for the existing parser.
 *
 * The header block above the table header is read for the currency and then
 * dropped: it is never part of the table, the CSV, the column preview, an error
 * or any download.
 */
import type { ColumnMap } from '../parser/types.js';
import { currencyFromBlock, findHeaderRow, guessColumnMap, isDateCell, isRepeatedHeader } from './headerRow.js';
import { directionPhrase, isPaymentPhrase, merchantKey } from './merchantKey.js';
import type { DirectionGroup, Grid, ImportedTable } from './types.js';

const clean = (cell: string | undefined): string => (cell ?? '').replace(/\s+/g, ' ').trim();

/** The column that starts a record: the guessed date column, else the column that holds the most dates. */
function dateColumn(header: readonly string[], rows: Grid): number {
  const guessed = guessColumnMap(header)?.date;
  if (guessed !== undefined) return guessed;
  let best = 0;
  let bestHits = -1;
  header.forEach((_, i) => {
    const hits = rows.filter((r) => isDateCell(r[i] ?? '')).length;
    if (hits > bestHits) {
      best = i;
      bestHits = hits;
    }
  });
  return best;
}

/** Amount, debit/credit and document-number columns: their wrapped pieces join without a space. */
function numericColumns(header: readonly string[], map: ColumnMap | null): Set<number> {
  const out = new Set<number>();
  for (const i of [map?.amount, map?.debit, map?.credit]) if (i !== undefined) out.add(i);
  header.forEach((h, i) => {
    const label = h.toLowerCase();
    if (/(номер|№|number|\bno\b|reference|ref)/.test(label) && !/(дата|date)/.test(label)) out.add(i);
  });
  return out;
}

/**
 * True when `tail` is the last digits of an amount the PDF wrapped onto the
 * next line: "12000000.0" + "0". A whole amount (a total) is never a tail.
 */
export function isAmountTail(head: string, tail: string): boolean {
  if (head === '' || tail === '' || tail.length > 4 || !/^\d*[.,]?\d*$/.test(tail)) return false;
  if (/\d[.,]\d{2}$/.test(head)) return false; // already complete
  return /^-?\d+(?:[.,]\d{1,2})?$/.test(`${head}${tail}`.replace(/\s/g, ''));
}

function fit(row: readonly string[], width: number): string[] {
  return Array.from({ length: width }, (_, i) => clean(row[i]));
}

/**
 * The table in a grid, or null when there is no header row.
 *
 * - Rows above the header row are the header block (currency only, then dropped).
 * - Repeated header rows (one per page) are skipped.
 * - A row with a date in the date column starts a record; a row without a date
 *   and without an amount continues the record above (wrapped descriptions,
 *   merged cells). A row with an amount but no date (a total) ends the record.
 */
export function importGrid(grid: Grid, source: ImportedTable['source'], extraBlock: readonly string[] = []): ImportedTable | null {
  const rows = grid.map((r) => r.map(clean)).filter((r) => r.some((c) => c !== ''));
  const h = findHeaderRow(rows);
  if (h < 0) return null;
  let header = rows[h] ?? [];
  while (header.length > 0 && header[header.length - 1] === '') header = header.slice(0, -1);
  const width = header.length;
  const block = [...extraBlock, ...rows.slice(0, h).map((r) => r.filter(Boolean).join(' '))];
  const body = rows.slice(h + 1).filter((r) => !isRepeatedHeader(r, header));
  const dateIdx = dateColumn(header, body);
  const map = guessColumnMap(header);
  const amountIdx = map?.amount;
  const numeric = numericColumns(header, map);

  const records: string[][] = [];
  let current: string[] | null = null;
  for (const raw of body) {
    const row = fit(raw, width);
    if (isDateCell(row[dateIdx] ?? '')) {
      current = row;
      records.push(current);
      continue;
    }
    const amountCell = amountIdx !== undefined ? (row[amountIdx] ?? '') : '';
    const wrappedTail = current !== null && amountIdx !== undefined && isAmountTail(current[amountIdx] ?? '', amountCell);
    if ((amountCell !== '' && !wrappedTail) || current === null) {
      current = null; // a total or a stray line: not part of any record
      continue;
    }
    const rec: string[] = current;
    row.forEach((cell, i) => {
      if (cell === '') return;
      // A number wrapped onto the next line ("12000000.0" + "0") joins without a space.
      const glue = numeric.has(i) && /^[\d.,]+$/.test(cell) && /[\d.,]$/.test(rec[i] ?? '') ? '' : ' ';
      rec[i] = rec[i] ? `${rec[i]}${glue}${cell}` : cell;
    });
  }

  const currency = map?.currency === undefined ? currencyFromBlock(block) : '';
  return { header, rows: records, currency, source };
}

/** Description groups by their leading words, most common first, with payment groups preselected. */
export function directionGroups(table: ImportedTable, descIdx: number): DirectionGroup[] {
  const counts = new Map<string, number>();
  for (const row of table.rows) {
    const key = directionPhrase(row[descIdx] ?? '');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([key, count]) => ({ key, count, preselected: isPaymentPhrase(key) }))
    .sort((a, b) => b.count - a.count || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

export interface CsvOptions {
  /** The columns as guessed or as the user mapped them. */
  columnMap?: ColumnMap;
  /** Leading-word groups the user marked as money paid. Their amounts get a minus sign. */
  outflow?: ReadonlySet<string>;
}

/** The index the appended Currency column gets, or undefined when none is appended. */
export function appendedCurrencyIndex(table: ImportedTable): number | undefined {
  return table.currency !== '' ? table.header.length : undefined;
}

const quote = (cell: string): string => `"${cell.replace(/[\r\n]+/g, ' ').replace(/"/g, '""')}"`;

/**
 * CSV text for parseCsv. The description becomes the merchant key (volatile
 * tokens stripped, card payments keyed by merchant id). For an unsigned table
 * the user's outflow groups get a minus sign. The header block's currency is
 * appended as a Currency column.
 */
export function tableToCsv(table: ImportedTable, options: CsvOptions = {}): string {
  const descIdx = options.columnMap?.description;
  const amountIdx = options.columnMap?.amount;
  const addCurrency = appendedCurrencyIndex(table) !== undefined;
  const header = addCurrency ? [...table.header, 'Currency'] : table.header;
  const lines = [header.map(quote).join(',')];
  for (const source of table.rows) {
    const row = [...source];
    if (descIdx !== undefined) {
      const description = row[descIdx] ?? '';
      if (options.outflow && amountIdx !== undefined) {
        const amount = (row[amountIdx] ?? '').trim();
        if (options.outflow.has(directionPhrase(description)) && amount !== '' && !amount.startsWith('-')) {
          row[amountIdx] = `-${amount}`;
        }
      }
      row[descIdx] = merchantKey(description);
    }
    if (addCurrency) row.push(table.currency);
    lines.push(row.map(quote).join(','));
  }
  return lines.join('\n');
}

/** The column map to start with: the guess, with the appended Currency column when there is one. */
export function initialColumnMap(table: ImportedTable): ColumnMap | null {
  const guess = guessColumnMap(table.header);
  if (!guess) return null;
  const currency = appendedCurrencyIndex(table);
  return currency !== undefined && guess.currency === undefined ? { ...guess, currency } : guess;
}
