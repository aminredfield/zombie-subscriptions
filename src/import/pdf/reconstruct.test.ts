import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { hasTextLayer, reconstructTable, toLines, type PdfTextItem } from './reconstruct.js';
import { importGrid } from '../buildTable.js';
import { OWNER, TABLE_HEADER, graveRecords, layoutStatement, runWidth, type TextRun } from '../../test/gravebank.js';

const items = (pages: TextRun[][]): PdfTextItem[][] =>
  pages.map((p) => p.map((r) => ({ str: r.text.replace(/\u200B/g, ''), x: r.x, y: r.y, width: runWidth(r) })));

function rows(linesPerPage: number | number[]): string[][] {
  const rebuilt = reconstructTable(items(layoutStatement(graveRecords(), { linesPerPage })));
  if (!rebuilt) throw new Error('no table');
  const table = importGrid(rebuilt.grid, 'pdf', rebuilt.block);
  if (!table) throw new Error('no table');
  return table.rows;
}

describe('reconstructTable', () => {
  it('column bounds come from the header; each record is one row with its wrapped description', () => {
    const rebuilt = reconstructTable(items(layoutStatement(graveRecords(), { linesPerPage: 60 })));
    expect(rebuilt?.grid[0]).toEqual([...TABLE_HEADER]);
    const table = rebuilt ? importGrid(rebuilt.grid, 'pdf', rebuilt.block) : null;
    const first = graveRecords()[0];
    expect(table?.rows[0]).toEqual([
      `${first?.date} ${first?.time}`,
      first?.date,
      first?.docNo,
      first?.amount,
      first?.lines.join(' ').replace(/\u200B/g, ''),
    ]);
    expect(table?.currency).toBe('UZS');
  });

  it('keeps the header block aside (for the currency) and out of the grid', () => {
    const rebuilt = reconstructTable(items(layoutStatement(graveRecords())));
    expect(rebuilt?.block.join(' ')).toContain('UZS');
    const grid = JSON.stringify(rebuilt?.grid);
    expect(grid).not.toContain(OWNER.name);
    expect(grid).not.toContain(OWNER.passport);
  });

  it('drops running heads, repeated headers and footers', () => {
    const table = rows(25);
    const all = JSON.stringify(table);
    expect(all).not.toContain('Страница');
    expect(all).not.toContain('стр.');
    expect(table).toHaveLength(graveRecords().length);
  });

  it('groups items into lines by y and orders them by x', () => {
    const lines = toLines([
      { str: 'b', x: 50, y: 10.5, width: 4 },
      { str: 'a', x: 10, y: 10, width: 4 },
      { str: 'c', x: 10, y: 30, width: 4 },
      { str: ' ', x: 90, y: 30, width: 4 },
    ]);
    expect(lines.map((l) => l.items.map((i) => i.str).join(''))).toEqual(['ab', 'c']);
  });

  it('no header row → null; no text → not a text layer', () => {
    expect(reconstructTable([[{ str: 'hello', x: 10, y: 10, width: 20 }]])).toBeNull();
    expect(hasTextLayer([[], [{ str: '  ', x: 0, y: 0, width: 0 }]])).toBe(false);
  });

  it('property: however the records are split across pages, the rows are the same', () => {
    const reference = rows(60);
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 3, max: 60 }), { minLength: 1, maxLength: 6 }), (capacities) => {
        expect(rows(capacities)).toEqual(reference);
      }),
      { numRuns: 60 },
    );
  });
});
