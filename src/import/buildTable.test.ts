import { describe, it, expect } from 'vitest';
import { directionGroups, importGrid, initialColumnMap, isAmountTail, tableToCsv } from './buildTable.js';
import { currencyFromBlock, findHeaderRow, guessColumnMap, isHeaderRow } from './headerRow.js';
import { parseCsv } from '../parser/parseCsv.js';
import { HEADER_BLOCK, OWNER, TABLE_HEADER, graveRecords } from '../test/gravebank.js';
import type { Grid } from './types.js';

/** The statement as a spreadsheet would hold it: header block, header, records with wrapped lines. */
function statementGrid(): Grid {
  const grid: Grid = HEADER_BLOCK.map((l) => [l]);
  grid.push([...TABLE_HEADER]);
  graveRecords().forEach((r, i) => {
    if (i === 8) grid.push([...TABLE_HEADER]); // a repeated header in the middle
    r.lines.forEach((line, li) =>
      grid.push(li === 0 ? [`${r.date} ${r.time}`, r.date, r.docNo, r.amount, line] : ['', '', '', '', line]),
    );
  });
  grid.push(['', '', 'Итого', '9999999.00', '']);
  return grid;
}

describe('header row', () => {
  it('finds the table header below the header block', () => {
    const grid = statementGrid();
    expect(findHeaderRow(grid)).toBe(HEADER_BLOCK.length);
  });

  it('header-block lines are never header rows, even with header words', () => {
    expect(isHeaderRow([`Дата рождения: ${OWNER.birthDate}`, 'Сумма'])).toBe(false);
    expect(isHeaderRow(['Date', 'Amount', '12.00'])).toBe(false);
    expect(isHeaderRow(['Date', 'Description', 'Amount'])).toBe(true);
  });

  it('guesses the date-and-time column over the document date', () => {
    expect(guessColumnMap([...TABLE_HEADER])).toEqual({ date: 0, description: 4, amount: 3 });
    expect(guessColumnMap(['Booking date', 'Debit', 'Credit', 'Details'])).toEqual({ date: 0, description: 3, debit: 1, credit: 2 });
    expect(guessColumnMap(['Col A', 'Col B'])).toBeNull();
  });

  it('reads the account currency from the header block', () => {
    expect(currencyFromBlock(HEADER_BLOCK)).toBe('UZS');
    expect(currencyFromBlock(['Валюта: RUB'])).toBe('RUB');
    expect(currencyFromBlock(['Остаток в сум'])).toBe('UZS');
    expect(currencyFromBlock(['LLC Gravebank'])).toBe('');
  });
});

describe('importGrid', () => {
  const table = importGrid(statementGrid(), 'xlsx');
  if (!table) throw new Error('no table');

  it('one row per record, wrapped lines joined, repeated header and total dropped', () => {
    const records = graveRecords();
    expect(table.rows).toHaveLength(records.length);
    expect(table.rows[0]?.[4]).toBe(records[0]?.lines.join(' '));
    expect(table.rows.some((r) => r.includes('Итого'))).toBe(false);
    expect(table.rows.some((r) => r[0] === TABLE_HEADER[0])).toBe(false);
    expect(table.currency).toBe('UZS');
  });

  it('the header block never reaches the table, the CSV, the parse result or an error', () => {
    const map = initialColumnMap(table) ?? undefined;
    const csv = tableToCsv(table, { columnMap: map });
    const result = parseCsv(csv, { ...(map ? { columnMap: map } : {}), amountSign: 'keep' });
    const everything = JSON.stringify(table) + csv + JSON.stringify(result);
    for (const secret of [OWNER.name, OWNER.passport, OWNER.birthDate, OWNER.account, 'Gravebank Statement', 'Паспорт']) {
      expect(everything).not.toContain(secret);
    }
  });

  it('joins wrapped pieces of numeric columns without a space; text with a space', () => {
    const t = importGrid(
      [
        ['Дата', 'Номер документа', 'Сумма', 'Назначение платежа'],
        ['2026-01-05', '3758808', '12000000.0', 'Оплата по карте'],
        ['', '3', '0', 'GRIMBYTE CLOUD'],
        ['2026-01-06', '1', '1200000', 'Second'],
        ['', '', '0.00', 'line'],
        ['', '', 'Итого', ''],
        ['', '', '13200000.00', ''],
      ],
      'pdf',
    );
    expect(t?.rows).toEqual([
      ['2026-01-05', '37588083', '12000000.00', 'Оплата по карте GRIMBYTE CLOUD'],
      ['2026-01-06', '1', '12000000.00', 'Second line'],
    ]);
  });

  it('a complete amount on a following line is a total, never a tail', () => {
    expect(isAmountTail('12000000.0', '0')).toBe(true);
    expect(isAmountTail('12000000.', '00')).toBe(true);
    expect(isAmountTail('1200000', '0.00')).toBe(true);
    expect(isAmountTail('69599.00', '0')).toBe(false);
    expect(isAmountTail('69599.00', '13200000.00')).toBe(false);
    expect(isAmountTail('', '0')).toBe(false);
    expect(isAmountTail('12.3', 'ab')).toBe(false);
  });

  it('returns null when there is no header row', () => {
    expect(importGrid([['just', 'words'], ['2026-01-01', '5']], 'xlsx')).toBeNull();
  });
});

describe('direction groups and CSV', () => {
  const table = importGrid(statementGrid(), 'xlsx');
  if (!table) throw new Error('no table');
  const map = initialColumnMap(table);
  if (!map) throw new Error('no map');

  it('groups by leading words with counts, payment groups preselected', () => {
    const groups = directionGroups(table, map.description);
    expect(groups[0]).toEqual({ key: 'Оплата по карте', count: 18, preselected: true });
    expect(groups.map((g) => [g.key, g.count, g.preselected])).toEqual([
      ['Оплата по карте', 18, true],
      ['Поступление', 6, false],
      ['Возврат оплаты', 1, false],
      ['Зачисление', 1, false],
    ]);
  });

  it('marks the chosen groups as money out and keys the descriptions', () => {
    const csv = tableToCsv(table, { columnMap: map, outflow: new Set(['Оплата по карте']) });
    const lines = csv.split('\n');
    expect(lines[0]).toBe('"Дата и время","Дата документа","№ документа","Сумма","Назначение платежа","Currency"');
    expect(lines[1]).toContain('"-69599.00","MID000000010001882","UZS"');
    expect(csv).toContain('"4500000.00"');
    expect(csv).not.toContain('-4500000.00');
    expect(csv).not.toMatch(/RRN|\.xml|\u200B/);
  });

  it('the CSV parses with the guessed columns into signed transactions in the account currency', () => {
    const csv = tableToCsv(table, { columnMap: map, outflow: new Set(['Оплата по карте']) });
    const result = parseCsv(csv, { columnMap: map, amountSign: 'keep' });
    if (result.kind !== 'ParseSuccess') throw new Error(result.kind);
    expect(result.errors).toEqual([]);
    const first = result.transactions[0];
    expect(first).toMatchObject({ date: '2026-01-05', amount: -6959900, currency: 'UZS', rawDescriptor: 'MID000000010001882' });
    expect(result.transactions.find((t) => t.rawDescriptor === 'Refund GRIMBYTE CLOUD')?.refund).toBe(true);
  });
});
