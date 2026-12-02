/**
 * The real-statement header shape: a band of two-line labels with one-line
 * labels centred between them. Positioned items as pdf.js reports them.
 */
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { reconstructTable, type PdfTextItem } from './reconstruct.js';
import { directionGroups, importGrid, initialColumnMap, tableToCsv } from '../buildTable.js';
import { parseCsv } from '../../parser/parseCsv.js';
import { detectAll } from '../../detection/detectAll.js';
import { toMonster } from '../../monsters/Monster.js';
import { OWNER, graveRecords, runWidth, type TextRun } from '../../test/gravebank.js';
import { BAND_LABELS, WRAP_AMOUNT_AT, bandRecords, docNumber, layoutBandStatement } from '../../test/gravebankBand.js';

const items = (pages: TextRun[][]): PdfTextItem[][] =>
  pages.map((p) => p.map((r) => ({ str: r.text.replace(/\u200B/g, ''), x: r.x, y: r.y, width: runWidth(r) })));

function table(pages = layoutBandStatement()) {
  const rebuilt = reconstructTable(items(pages));
  if (!rebuilt) throw new Error('no header found');
  const t = importGrid(rebuilt.grid, 'pdf', rebuilt.block);
  if (!t) throw new Error('no table');
  return { rebuilt, table: t };
}

describe('a header band of two-line labels', () => {
  it('gives 5 columns with the labels joined top to bottom', () => {
    const { rebuilt, table: t } = table();
    expect(rebuilt.grid[0]).toEqual([...BAND_LABELS]);
    expect(t.header).toEqual([...BAND_LABELS]);
  });

  it('every record has its own date and time, document date, number, amount and description', () => {
    const { table: t } = table();
    const records = bandRecords();
    expect(t.rows).toHaveLength(records.length);
    t.rows.forEach((row, i) => {
      const r = records[i];
      expect(row).toHaveLength(5);
      expect(row[0]).toBe(`${r?.date} ${r?.time}`);
      expect(row[1]).toBe(r?.date.split('-').reverse().join('.'));
      expect(row[2]).toBe(docNumber(i));
      expect(row[3]).toBe(r?.amount);
      expect(row[4]).toBe(r?.lines.join(' ').replace(/\u200B/g, ''));
    });
  });

  it('the header repeats on every page and is never read as data', () => {
    const pages = layoutBandStatement();
    expect(pages.length).toBeGreaterThan(2);
    const { table: t } = table(pages);
    const all = JSON.stringify(t.rows);
    for (const word of ['операции', 'транзакции', 'Назначение платежа', 'стр.', 'Страница']) expect(all).not.toContain(word);
  });

  it('the header block stays out; the currency comes from it', () => {
    const { rebuilt, table: t } = table();
    expect(t.currency).toBe('UZS');
    const grid = JSON.stringify(rebuilt.grid);
    for (const secret of [OWNER.name, OWNER.passport, OWNER.birthDate, OWNER.account]) expect(grid).not.toContain(secret);
  });

  it('initialColumnMap finds date, amount and description', () => {
    const { table: t } = table();
    expect(initialColumnMap(t)).toEqual({ date: 0, description: 4, amount: 3, currency: 5 });
  });

  it('the whole path reaches the Ghost "Card payment · merchant …1882"', () => {
    const { table: t } = table();
    const map = initialColumnMap(t);
    if (!map) throw new Error('no map');
    const paid = new Set(directionGroups(t, map.description).filter((g) => g.preselected).map((g) => g.key));
    const result = parseCsv(tableToCsv(t, { columnMap: map, outflow: paid }), { columnMap: map, amountSign: 'keep' });
    if (result.kind !== 'ParseSuccess') throw new Error(result.kind);
    expect(result.errors).toEqual([]);
    const monsters = detectAll(result.transactions).map((c) => toMonster(c, 'dormant'));
    const ghost = monsters.find((m) => m.types.includes('Ghost'));
    expect(ghost?.name).toBe('Card payment · merchant …1882');
    expect(monsters.map((m) => m.name)).toContain('Grimbyte Cloud');
  });

  it('property: however records split across pages, the rows are the same', () => {
    const reference = table().table.rows;
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 3, max: 70 }), { minLength: 1, maxLength: 5 }), (capacities) => {
        expect(table(layoutBandStatement(bandRecords(), { linesPerPage: capacities })).table.rows).toEqual(reference);
      }),
      { numRuns: 40 },
    );
  });
});

describe('amounts wrapped onto the next line', () => {
  it('the fixture really wraps long amounts', () => {
    expect(bandRecords().filter((r) => r.amount.length >= WRAP_AMOUNT_AT).map((r) => r.amount)).toContain('12000000.00');
    const runs = layoutBandStatement().flat();
    expect(runs.some((r) => r.text === '12000000.0')).toBe(true);
  });

  it('every amount cell is a clean number, the wrapped digit joined without a space', () => {
    const { table: t } = table();
    for (const row of t.rows) expect(row[3]).toMatch(/^\d+\.\d{2}$/);
    expect(t.rows.map((r) => r[3])).toContain('12000000.00');
    expect(t.rows.filter((r) => r[3] === '4500000.00')).toHaveLength(6);
  });

  it('the wrapped amount does not cut the description short', () => {
    const { table: t } = table();
    const big = t.rows.find((r) => r[3] === '12000000.00');
    expect(big?.[4]).toBe(bandRecords().find((r) => r.amount === '12000000.00')?.lines.join(' '));
  });
});

describe('cells never merge across columns', () => {
  it('one pdf.js item spanning two columns is split at the column bound', () => {
    const pages = layoutBandStatement();
    const first = pages[0] ?? [];
    // Merge the amount and the first description run of the first record into one item, as some writers emit.
    const amountIndex = first.findIndex((r) => r.text === graveRecords()[0]?.amount);
    const amount = first[amountIndex];
    const descIndex = first.findIndex((r, i) => i > amountIndex && r.x === 340 && r.y === amount?.y);
    const desc = first[descIndex];
    if (!amount || !desc) throw new Error('fixture changed');
    const gap = ' '.repeat(Math.round((desc.x - amount.x - runWidth(amount)) / 4));
    const merged: TextRun = { ...amount, text: `${amount.text}${gap}${desc.text}` };
    const patched = [first.filter((_, i) => i !== amountIndex && i !== descIndex).concat(merged), ...pages.slice(1)];
    const row = table(patched).table.rows[0];
    expect(row?.[3]).toBe(amount.text);
    expect(row?.[4]?.startsWith(desc.text.replace(/\u200B/g, ''))).toBe(true);
  });
});
