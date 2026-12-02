/**
 * Honest empty result: a statement of irregular card purchases (different
 * amounts, no monthly rhythm) must not produce monsters. The PDF path is the
 * real-export layout (header band, wrapped descriptions, real description shape).
 */
import { describe, it, expect } from 'vitest';
import { reconstructTable, type PdfTextItem } from './pdf/reconstruct.js';
import { directionGroups, importGrid, initialColumnMap, tableToCsv } from './buildTable.js';
import { parseCsv } from '../parser/parseCsv.js';
import { detectAll } from '../detection/detectAll.js';
import { runWidth } from '../test/gravebank.js';
import { layoutBandStatement } from '../test/gravebankBand.js';
import { IRREGULAR_MIDS, MEMBERSHIP_AMOUNT, irregularRecords, type IrregularOptions } from '../test/gravebankIrregular.js';

function charges(options: IrregularOptions = {}) {
  const pages = layoutBandStatement(irregularRecords(1031, options));
  const items: PdfTextItem[][] = pages.map((p) => p.map((r) => ({ str: r.text, x: r.x, y: r.y, width: runWidth(r) })));
  const rebuilt = reconstructTable(items);
  if (!rebuilt) throw new Error('no header');
  const table = importGrid(rebuilt.grid, 'pdf', rebuilt.block);
  if (!table) throw new Error('no table');
  const map = initialColumnMap(table);
  if (!map) throw new Error('no map');
  const paid = new Set(directionGroups(table, map.description).filter((g) => g.preselected).map((g) => g.key));
  const result = parseCsv(tableToCsv(table, { columnMap: map, outflow: paid }), { columnMap: map, amountSign: 'keep' });
  if (result.kind !== 'ParseSuccess') throw new Error(result.kind);
  return { table, result, found: detectAll(result.transactions) };
}

describe('irregular purchases', () => {
  it('the fixture: 130 payments to one merchant, 3–6 to each of five others, over 12 months', () => {
    const records = irregularRecords();
    const busy = records.filter((r) => r.lines.join(' ').includes(IRREGULAR_MIDS.busy));
    expect(busy).toHaveLength(130);
    expect(new Set(busy.map((r) => r.amount)).size).toBeGreaterThan(120);
    const months = new Set(busy.map((r) => r.date.slice(0, 7)));
    expect(months.size).toBe(12);
    for (const mid of IRREGULAR_MIDS.occasional) {
      const n = records.filter((r) => r.lines.join(' ').includes(mid)).length;
      expect(n).toBeGreaterThanOrEqual(3);
      expect(n).toBeLessThanOrEqual(6);
    }
  });

  it('every payment keeps its own merchant: one key per merchant id, never one big merchant', () => {
    const { result } = charges();
    expect(result.errors).toEqual([]);
    const keys = new Set(result.transactions.map((t) => t.rawDescriptor));
    expect(keys).toEqual(new Set([IRREGULAR_MIDS.busy, ...IRREGULAR_MIDS.occasional].map((m) => `MID${m}`)));
  });

  it('no Doppelganger and no Vampire is invented', () => {
    const { found } = charges();
    const types = found.flatMap((c) => c.monsters.map((m) => m.type));
    expect(types).not.toContain('Doppelganger');
    expect(types).not.toContain('Vampire');
  });

  it('nothing recurs, so there is nothing to hunt', () => {
    expect(charges().found).toEqual([]);
  });

  it.each([
    ['2 chance repeats a week apart', { chanceRepeats: 2 }],
    ['3 chance repeats a week apart', { chanceRepeats: 3 }],
    ['4 chance repeats a week apart', { chanceRepeats: 4 }],
    ['same-day equal pairs', { sameDayPairs: 4 }],
    ['chance repeats and same-day pairs', { chanceRepeats: 4, sameDayPairs: 4 }],
  ])('the busy shop gives no grave at all, even with %s', (_label, options: IrregularOptions) => {
    const { found } = charges(options);
    expect(found).toEqual([]);
  });

  it('the same seeds with other generators: never a grave for the shop', () => {
    for (const seed of [1, 7, 42, 99, 2025, 31337]) {
      const pages = layoutBandStatement(irregularRecords(seed, { chanceRepeats: 3, sameDayPairs: 3 }));
      const items: PdfTextItem[][] = pages.map((p) => p.map((r) => ({ str: r.text, x: r.x, y: r.y, width: runWidth(r) })));
      const rebuilt = reconstructTable(items);
      const table = rebuilt ? importGrid(rebuilt.grid, 'pdf', rebuilt.block) : null;
      const map = table ? initialColumnMap(table) : null;
      if (!table || !map) throw new Error('no table');
      const result = parseCsv(tableToCsv(table, { columnMap: map, outflow: new Set(['Оплата по карте']) }), {
        columnMap: map,
        amountSign: 'keep',
      });
      if (result.kind !== 'ParseSuccess') throw new Error(result.kind);
      expect(detectAll(result.transactions), `seed ${seed}`).toEqual([]);
    }
  });

  it('a shop that also bills a monthly membership gives exactly the membership', () => {
    const { found } = charges({ membershipMonths: 12, chanceRepeats: 3, sameDayPairs: 2 });
    expect(found).toHaveLength(1);
    const membership = found[0];
    expect(membership?.interval).toBe('monthly');
    expect(membership?.transactions).toHaveLength(12);
    expect(membership?.transactions.every((t) => t.amount === -Math.round(Number(MEMBERSHIP_AMOUNT) * 100))).toBe(true);
    expect(membership?.monsters.map((m) => m.type)).not.toContain('Doppelganger');
  });

  it('a membership of only 3 months at the shop is still found', () => {
    const { found } = charges({ membershipMonths: 3 });
    expect(found.map((c) => [c.interval, c.transactions.length])).toEqual([['monthly', 3]]);
  });
});
