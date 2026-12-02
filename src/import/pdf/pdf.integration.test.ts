// @vitest-environment node
/**
 * The real pdf.js (Node build) on SYNTHETIC PDFs written by the test PDF writer:
 * text extraction, table reconstruction, the header block left out, and the
 * whole path down to the graves.
 */
import { describe, it, expect, beforeAll } from 'vitest';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import { extractPdfPages } from './extract.js';
import { hasTextLayer, reconstructTable } from './reconstruct.js';
import { directionGroups, importGrid, initialColumnMap, tableToCsv } from '../buildTable.js';
import { parseCsv } from '../../parser/parseCsv.js';
import { detectAll } from '../../detection/detectAll.js';
import { toMonster } from '../../monsters/Monster.js';
import { OWNER, graveRecords, layoutStatement } from '../../test/gravebank.js';
import { writePdf } from '../../test/pdfWriter.js';
import { BAND_LABELS, docNumber, layoutBandStatement } from '../../test/gravebankBand.js';

beforeAll(() => {
  const require = createRequire(import.meta.url);
  pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(require.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs')).href;
});

function bytes(u8: Uint8Array): ArrayBuffer {
  return u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;
}

async function tableFrom(u8: Uint8Array) {
  const pages = await extractPdfPages(pdfjs, bytes(u8));
  const rebuilt = reconstructTable(pages);
  if (!rebuilt) throw new Error('no table');
  const table = importGrid(rebuilt.grid, 'pdf', rebuilt.block);
  if (!table) throw new Error('no table');
  return { pages, table };
}

describe('PDF statements through pdf.js', () => {
  const records = graveRecords();
  const pdf = writePdf(layoutStatement(records, { linesPerPage: 40 }));

  it('extracts Cyrillic text from several pages (pdf.js itself drops zero-width spaces)', async () => {
    const pages = await extractPdfPages(pdfjs, bytes(pdf));
    expect(pages.length).toBeGreaterThan(2);
    const text = pages.flat().map((i) => i.str).join(' ');
    expect(text).toContain('Оплата');
    expect(text).not.toContain('\u200B');
    expect(hasTextLayer(pages)).toBe(true);
  });

  it('rebuilds one row per record, with the wrapped description joined', async () => {
    const { table } = await tableFrom(pdf);
    expect(table.header).toEqual(['Дата и время', 'Дата документа', '№ документа', 'Сумма', 'Назначение платежа']);
    expect(table.rows).toHaveLength(records.length);
    const first = records[0];
    expect(table.rows[0]?.[0]).toBe(`${first?.date} ${first?.time}`);
    expect(table.rows[0]?.[3]).toBe(first?.amount);
    expect(table.rows[0]?.[4]).toBe(first?.lines.join(' ').replace(/\u200B/g, ''));
    expect(table.currency).toBe('UZS');
  });

  it('never carries the header block: no owner name, passport or birth date anywhere', async () => {
    const { table } = await tableFrom(pdf);
    const csv = tableToCsv(table, { columnMap: initialColumnMap(table) ?? undefined });
    const everything = JSON.stringify(table) + csv;
    for (const secret of [OWNER.name, OWNER.passport, OWNER.birthDate, OWNER.account]) {
      expect(everything).not.toContain(secret);
    }
  });

  it('groups directions, then finds the id-only card payment as a Ghost', async () => {
    const { table } = await tableFrom(pdf);
    const map = initialColumnMap(table);
    if (!map) throw new Error('columns not recognised');
    const groups = directionGroups(table, map.description);
    expect(groups.find((g) => g.key === 'Оплата по карте')).toMatchObject({ count: 18, preselected: true });
    expect(groups.find((g) => g.key === 'Поступление')?.preselected).toBe(false);
    expect(groups.find((g) => g.key === 'Возврат оплаты')?.preselected).toBe(false);
    const paid = new Set(groups.filter((g) => g.preselected).map((g) => g.key));
    const result = parseCsv(tableToCsv(table, { columnMap: map, outflow: paid }), { columnMap: map, amountSign: 'keep' });
    if (result.kind !== 'ParseSuccess') throw new Error(result.kind);
    expect(result.errors).toEqual([]);
    const monsters = detectAll(result.transactions).map((c) => toMonster(c, 'dormant'));
    const ghost = monsters.find((m) => m.types.includes('Ghost'));
    expect(ghost?.name).toBe('Card payment · merchant …1882');
    expect(ghost?.charge.currency).toBe('UZS');
    expect(monsters.find((m) => m.name === 'Grimbyte Cloud')).toBeDefined();
    // No original-currency data: a price change is never called a Vampire (it may be conversion).
    const haunt = monsters.find((m) => m.name === 'Haunt and Stream');
    expect(haunt?.types).not.toContain('Vampire');
    expect(haunt?.charge.amountNote).toBe('Amount changed — may be currency conversion');
  });

  it('the real-statement header band (two-line labels) gives 5 columns and the Ghost', async () => {
    const { table } = await tableFrom(writePdf(layoutBandStatement()));
    expect(table.header).toEqual([...BAND_LABELS]);
    expect(table.rows).toHaveLength(records.length + 1);
    for (const row of table.rows) expect(row[3]).toMatch(/^\d+\.\d{2}$/);
    expect(table.rows[0]?.slice(0, 4)).toEqual([
      `${records[0]?.date} ${records[0]?.time}`,
      records[0]?.date.split('-').reverse().join('.'),
      docNumber(0),
      records[0]?.amount,
    ]);
    const map = initialColumnMap(table);
    expect(map).toMatchObject({ date: 0, amount: 3, description: 4 });
    if (!map) return;
    const paid = new Set(directionGroups(table, map.description).filter((g) => g.preselected).map((g) => g.key));
    const result = parseCsv(tableToCsv(table, { columnMap: map, outflow: paid }), { columnMap: map, amountSign: 'keep' });
    if (result.kind !== 'ParseSuccess') throw new Error(result.kind);
    const ghost = detectAll(result.transactions)
      .map((c) => toMonster(c, 'dormant'))
      .find((m) => m.types.includes('Ghost'));
    expect(ghost?.name).toBe('Card payment · merchant …1882');
  });

  it('a PDF with no text layer is recognised as a scanned image', async () => {
    const scanned = writePdf(layoutStatement(records.slice(0, 3)), true);
    const pages = await extractPdfPages(pdfjs, bytes(scanned));
    expect(hasTextLayer(pages)).toBe(false);
  });
});
