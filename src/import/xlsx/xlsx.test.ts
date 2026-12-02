import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { cellRef, isDateFormat, isDateFormatCode, numberText, serialToIso } from './cells.js';
import { ARCHIVE_LIMITS, ArchiveRefused, safeUnzip } from './unzip.js';
import { readWorkbook } from './xlsxReader.js';
import { XLSX_MESSAGES, chooseSheet, readXlsx } from './loadXlsx.js';
import { gravebankXlsx } from '../../test/gravebankXlsx.js';
import { OWNER, graveRecords } from '../../test/gravebank.js';
import { writeXlsx } from '../../test/xlsxWriter.js';

const ab = (u8: Uint8Array): ArrayBuffer => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;

describe('serial dates', () => {
  it('1900 system around the Lotus leap-year bug', () => {
    expect(serialToIso(1, false)).toBe('1900-01-01');
    expect(serialToIso(59, false)).toBe('1900-02-28');
    expect(serialToIso(60, false)).toBeNull(); // the fictitious 1900-02-29
    expect(serialToIso(61, false)).toBe('1900-03-01');
    expect(serialToIso(46027, false)).toBe('2026-01-05');
    expect(serialToIso(46027.75, false)).toBe('2026-01-05');
    expect(serialToIso(0, false)).toBeNull();
  });

  it('1904 system', () => {
    expect(serialToIso(0, true)).toBe('1904-01-01');
    expect(serialToIso(1, true)).toBe('1904-01-02');
    expect(serialToIso(46027 - 1462, true)).toBe('2026-01-05');
  });
});

describe('number formats and numbers', () => {
  it('recognises date formats and ignores quoted text, escapes and colours', () => {
    expect(isDateFormatCode('yyyy\\-mm\\-dd')).toBe(true);
    expect(isDateFormatCode('dd.mm.yyyy hh:mm')).toBe(true);
    expect(isDateFormatCode('[Red]#,##0.00')).toBe(false);
    expect(isDateFormatCode('#,##0.00 "сум"')).toBe(false);
    expect(isDateFormatCode('General')).toBe(false);
    expect(isDateFormat(14, new Map())).toBe(true);
    expect(isDateFormat(4, new Map())).toBe(false);
    expect(isDateFormat(164, new Map([[164, 'd mmm yyyy']]))).toBe(true);
  });

  it('prints stored numbers as plain decimals', () => {
    expect(numberText('69599')).toBe('69599');
    expect(numberText('1234.5')).toBe('1234.5');
    expect(numberText('0.30000000000000004')).toBe('0.3');
  });

  it('reads cell references', () => {
    expect(cellRef('A1')).toEqual({ col: 0, row: 0 });
    expect(cellRef('AB12')).toEqual({ col: 27, row: 11 });
  });
});

describe('readWorkbook', () => {
  const sheets = readWorkbook(gravebankXlsx());

  it('reads both sheets with shared strings, serial dates, numbers, text amounts and booleans', () => {
    expect(sheets.map((s) => s.name)).toEqual(['Card', 'Notes']);
    const card = sheets[0]?.grid ?? [];
    const firstRecord = card.find((r) => r[0] === '2026-01-05');
    expect(firstRecord?.slice(0, 4)).toEqual(['2026-01-05', '2026-01-05', 'D100', '69599']);
    expect(card.some((r) => r[3] === '129 900.00')).toBe(true);
    expect(sheets[1]?.grid[2]?.[0]).toBe('TRUE');
  });

  it('uses the cached value of a formula and never evaluates it', () => {
    const card = sheets[0]?.grid ?? [];
    expect(card.some((r) => r.includes('99999999'))).toBe(true);
    expect(JSON.stringify(card)).not.toContain('SUM(');
  });

  it('reads the 1904 date system', () => {
    const grid = readWorkbook(gravebankXlsx({ date1904: true }))[0]?.grid ?? [];
    expect(grid.some((r) => r[0] === '2026-01-05')).toBe(true);
  });

  it('reads an .xlsm without touching its macros', () => {
    const bytes = writeXlsx([{ name: 'Card', rows: [['Date', 'Description', 'Amount'], ['2026-01-05', 'GHOUL GYM', -4500]] }], {
      extra: { 'xl/vbaProject.bin': new Uint8Array(4096).fill(7) },
    });
    const grid = readWorkbook(bytes)[0]?.grid ?? [];
    expect(grid[1]).toEqual(['2026-01-05', 'GHOUL GYM', '-4500']);
  });
});

describe('choosing a sheet', () => {
  it('picks the sheet with the most date rows and drops the header block', () => {
    const outcome = readXlsx(ab(gravebankXlsx()));
    if (!outcome.ok || !('table' in outcome)) throw new Error('expected a table');
    expect(outcome.table.rows).toHaveLength(graveRecords().length);
    expect(outcome.table.currency).toBe('UZS');
    const all = JSON.stringify(outcome.table);
    for (const secret of [OWNER.name, OWNER.passport, OWNER.birthDate, OWNER.account]) expect(all).not.toContain(secret);
  });

  it('asks when two sheets are close, and the pick carries on', () => {
    const outcome = readXlsx(ab(gravebankXlsx({ twinSheet: true })));
    if (!outcome.ok || !('choice' in outcome)) throw new Error('expected a question');
    expect(outcome.choice.sheets.map((s) => s.name)).toEqual(['Card', 'Card copy']);
    expect(outcome.choice.sheets[0]?.rows).toBeGreaterThan(20);
    const picked = outcome.pick('Card copy');
    expect(picked.ok && 'table' in picked).toBe(true);
  });

  it('a workbook with no dates has no table', () => {
    expect(chooseSheet([{ name: 'A', grid: [['x', 'y']] }])).toEqual({ ok: false, message: XLSX_MESSAGES.noTable });
  });

  it('a file that is not a zip is unreadable, not a crash', () => {
    expect(readXlsx(ab(strToU8('not a zip')))).toEqual({ ok: false, message: XLSX_MESSAGES.unreadable });
  });
});

describe('zip-bomb limits', () => {
  const refusedFor = (files: Record<string, Uint8Array>): string | null => {
    try {
      safeUnzip(zipSync(files, { level: 9 }), () => true);
      return null;
    } catch (e) {
      return e instanceof ArchiveRefused ? e.reason : 'other';
    }
  };

  it('refuses more than 200 entries', () => {
    const files = Object.fromEntries(Array.from({ length: ARCHIVE_LIMITS.maxEntries + 1 }, (_, i) => [`f${i}.xml`, strToU8('<a/>')]));
    expect(refusedFor(files)).toBe('entries');
    const ok = Object.fromEntries(Array.from({ length: ARCHIVE_LIMITS.maxEntries }, (_, i) => [`f${i}.xml`, strToU8('<a/>')]));
    expect(refusedFor(ok)).toBeNull();
  });

  it('refuses more than 20 MB uncompressed', () => {
    const chunk = () => crypto.getRandomValues(new Uint8Array(65536));
    const big = new Uint8Array(21 * 1024 * 1024);
    for (let i = 0; i < big.length; i += 65536) big.set(chunk().subarray(0, Math.min(65536, big.length - i)), i);
    expect(refusedFor({ 'xl/big.xml': big })).toBe('size');
  });

  it('refuses an entry that expands more than 100 times', () => {
    expect(refusedFor({ 'xl/zeros.xml': new Uint8Array(2 * 1024 * 1024) })).toBe('ratio');
  });

  it('a refused archive gives a calm message', () => {
    const bomb = zipSync({ 'xl/workbook.xml': new Uint8Array(2 * 1024 * 1024) }, { level: 9 });
    expect(readXlsx(ab(bomb))).toEqual({ ok: false, message: XLSX_MESSAGES.refused });
  });
});
