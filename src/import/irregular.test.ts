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
import { IRREGULAR_MIDS, irregularRecords } from '../test/gravebankIrregular.js';

function charges() {
  const pages = layoutBandStatement(irregularRecords());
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
});
