import { describe, it, expect, beforeEach } from 'vitest';
import fc from 'fast-check';
import { readXlsx } from './loadXlsx.js';
import { initialColumnMap, tableToCsv } from '../buildTable.js';
import { parseCsv } from '../../parser/parseCsv.js';
import { detectAll } from '../../detection/detectAll.js';
import { toMonster } from '../../monsters/Monster.js';
import { answerDirection, beginImportOutcome, question, resetSession } from '../../monsters/parseSession.js';
import { monsters } from '../../monsters/monsterStore.js';
import { gravebankXlsx } from '../../test/gravebankXlsx.js';
import { isoToSerial, writeXlsx, type XCell } from '../../test/xlsxWriter.js';

const ab = (u8: Uint8Array): ArrayBuffer => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength) as ArrayBuffer;

beforeEach(() => resetSession());

describe('Gravebank workbook through the session', () => {
  it('asks the direction, then finds the Ghost card payment and the named payments', () => {
    beginImportOutcome(readXlsx(ab(gravebankXlsx())));
    expect(question.value?.kind).toBe('NeedsDirectionChoice');
    answerDirection(['Оплата по карте']);
    const names = monsters.value.map((m) => m.name);
    expect(names).toContain('Card payment · merchant …1882');
    expect(names).toContain('Grimbyte Cloud');
    expect(names).toContain('Haunt and Stream');
    const ghost = monsters.value.find((m) => m.name === 'Card payment · merchant …1882');
    expect(ghost?.types).toContain('Ghost');
    expect(ghost?.charge.currency).toBe('UZS');
    expect(ghost?.charge.annualCost).toBe(6959900 * 12);
  });

  it('the same statement in the 1904 date system gives the same graves', () => {
    beginImportOutcome(readXlsx(ab(gravebankXlsx())));
    answerDirection(['Оплата по карте']);
    const a = monsters.value.map((m) => [m.name, m.charge.annualCost]);
    resetSession();
    beginImportOutcome(readXlsx(ab(gravebankXlsx({ date1904: true }))));
    answerDirection(['Оплата по карте']);
    expect(monsters.value.map((m) => [m.name, m.charge.annualCost])).toEqual(a);
  });
});

const MERCHANTS = ['GHOUL GYM', 'WRAITH READS', 'CRYPT FITNESS', 'LANTERN CLUB', 'BONE BROTH BOX'] as const;

interface Txn {
  date: string;
  merchant: string;
  minor: number;
}

function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1 + n, d ?? 1));
  return dt.toISOString().slice(0, 10);
}

const txns = fc
  .array(
    fc.record({
      merchant: fc.constantFrom(...MERCHANTS),
      start: fc.integer({ min: 0, max: 200 }),
      count: fc.integer({ min: 1, max: 6 }),
      minor: fc.integer({ min: 100, max: 500_000 }),
    }),
    { minLength: 1, maxLength: 6 },
  )
  .map((series) => {
    const out: Txn[] = [];
    for (const s of series) {
      const start = new Date(Date.UTC(2025, 0, 1) + s.start * 86_400_000).toISOString().slice(0, 10);
      for (let i = 0; i < s.count; i++) out.push({ date: addMonths(start, i), merchant: s.merchant, minor: s.minor });
    }
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.merchant < b.merchant ? -1 : 1));
  });

const money = (minor: number): string => `-${(minor / 100).toFixed(2)}`;

function gravesFromCsv(list: readonly Txn[]): unknown {
  const csv = ['Date,Description,Amount', ...list.map((t) => `${t.date},${t.merchant},${money(t.minor)}`)].join('\n');
  const result = parseCsv(csv);
  if (result.kind !== 'ParseSuccess') throw new Error(result.kind);
  return detectAll(result.transactions).map((c) => {
    const m = toMonster(c, 'dormant');
    return [m.id, m.name, m.types, m.charge.annualCost, m.charge.interval];
  });
}

function gravesFromXlsx(list: readonly Txn[], textAmounts: boolean): unknown {
  const rows: XCell[][] = [['Date', 'Description', 'Amount']];
  for (const t of list) {
    rows.push([{ serial: isoToSerial(t.date), style: 'date' }, t.merchant, textAmounts ? money(t.minor) : -t.minor / 100]);
  }
  const outcome = readXlsx(ab(writeXlsx([{ name: 'Statement', rows }])));
  if (!outcome.ok || !('table' in outcome)) throw new Error('no table');
  const map = initialColumnMap(outcome.table) ?? undefined;
  const result = parseCsv(tableToCsv(outcome.table, { columnMap: map }), map ? { columnMap: map } : {});
  if (result.kind !== 'ParseSuccess') throw new Error(result.kind);
  return detectAll(result.transactions).map((c) => {
    const m = toMonster(c, 'dormant');
    return [m.id, m.name, m.types, m.charge.annualCost, m.charge.interval];
  });
}

describe('property: the same transactions as CSV and as XLSX give the same graves', () => {
  it('with numeric and with text amounts', () => {
    fc.assert(
      fc.property(txns, fc.boolean(), (list, textAmounts) => {
        expect(gravesFromXlsx(list, textAmounts)).toEqual(gravesFromCsv(list));
      }),
      { numRuns: 60 },
    );
  });
});
