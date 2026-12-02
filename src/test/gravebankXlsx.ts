/**
 * gravebankXlsx.ts — the SYNTHETIC Gravebank statement as a two-sheet workbook:
 * "Card" (the statement: header block, serial dates, text amounts, wrapped
 * descriptions in continuation rows, U+200B, a repeated header, a total) and
 * "Notes" (a short sheet with a couple of dates, so the reader must pick).
 */
import { HEADER_BLOCK, TABLE_HEADER, graveRecords } from './gravebank.js';
import { isoToSerial, writeXlsx, type XCell } from './xlsxWriter.js';

export interface GravebankXlsxOptions {
  date1904?: boolean;
  /** Write each description in one cell instead of continuation rows. */
  oneCell?: boolean;
  /** A second statement-like sheet of the same size (to make the reader ask). */
  twinSheet?: boolean;
}

/** Amount as text with a thousands space, as some exports do: "69 599.00". */
function spaced(amount: string): string {
  const [whole = '', cents = '00'] = amount.split('.');
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}.${cents}`;
}

export function gravebankRows(options: GravebankXlsxOptions = {}): XCell[][] {
  const rows: XCell[][] = HEADER_BLOCK.map((line) => [line]);
  rows.push([]);
  rows.push([...TABLE_HEADER]);
  graveRecords().forEach((r, i) => {
    if (i === 12) rows.push([...TABLE_HEADER]);
    const date: XCell = { serial: isoToSerial(r.date, options.date1904), style: 'date' };
    const docDate: XCell = { serial: isoToSerial(r.date, options.date1904), style: 'date' };
    // Mix: numbers for some rows, text with spaces for the rest.
    const amount: XCell = i % 2 === 0 ? Number(r.amount) : spaced(r.amount);
    if (options.oneCell) {
      rows.push([date, docDate, { inline: r.docNo }, amount, r.lines.join(' ')]);
      return;
    }
    r.lines.forEach((line, li) => rows.push(li === 0 ? [date, docDate, r.docNo, amount, line] : [null, null, null, null, line]));
  });
  rows.push([null, null, 'Итого', { formula: 'SUM(D10:D200)', cached: 99999999 }, null]);
  return rows;
}

export function gravebankXlsx(options: GravebankXlsxOptions = {}): Uint8Array {
  const card = { name: 'Card', rows: gravebankRows(options), merges: ['A1:E1'] };
  const notes = {
    name: 'Notes',
    rows: [['Date', 'Note'], [{ serial: isoToSerial('2026-01-01', options.date1904), style: 'date' as const }, 'Opened'], [true, 'Checked']],
  };
  const sheets = options.twinSheet ? [card, { ...card, name: 'Card copy' }] : [card, notes];
  return writeXlsx(sheets, { ...(options.date1904 ? { date1904: true } : {}) });
}
