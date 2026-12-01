/**
 * parseCsv.test.ts
 * Unit tests for every parser module, plus property-based tests (fast-check).
 *
 * Fixtures are imported at build time with ?raw — no network calls.
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

import { detectDelimiter } from './detectDelimiter.js';
import { detectColumns } from './detectColumns.js';
import { detectDateFormat, parseDateToIso } from './detectDateFormat.js';
import { detectAmountFormat, parseAmountToMinorUnits } from './detectAmountFormat.js';
import { normaliseDescriptor } from './normaliseDescriptor.js';
import { parseRow } from './parseRow.js';
import { parseCsv } from './parseCsv.js';
import type { ColumnMap, ParseSuccess, Transaction } from './types.js';

import fixture1 from '../fixtures/parser/dialect-1-comma-iso.SYNTHETIC.csv?raw';
import fixture2 from '../fixtures/parser/dialect-2-semicolon-ru.SYNTHETIC.csv?raw';
import fixture3 from '../fixtures/parser/dialect-3-tab-preamble.SYNTHETIC.csv?raw';
import fixture4 from '../fixtures/parser/dialect-4-multicurrency.SYNTHETIC.csv?raw';

/** Assert result is ParseSuccess and return it typed. */
function assertSuccess(result: ReturnType<typeof parseCsv>): ParseSuccess {
  expect(result.kind).toBe('ParseSuccess');
  return result as ParseSuccess;
}

/** Get a transaction by index with a typed non-null assertion. */
function txn(ok: ParseSuccess, i: number): Transaction {
  const t = ok.transactions[i];
  if (!t) throw new Error(`No transaction at index ${i}`);
  return t;
}

// ─────────────────────────────────────────────────────────────────────────────
// Task 2 — Delimiter detection
// ─────────────────────────────────────────────────────────────────────────────
describe('detectDelimiter', () => {
  it('detects comma', () => {
    expect(detectDelimiter('Date,Description,Amount')).toBe(',');
  });
  it('detects semicolon', () => {
    expect(detectDelimiter('дата;описание;сумма')).toBe(';');
  });
  it('detects tab', () => {
    expect(detectDelimiter('Date\tDescription\tAmount')).toBe('\t');
  });
  it('ignores commas inside quoted fields', () => {
    expect(detectDelimiter('"Name,Surname";Amount;Date')).toBe(';');
  });
  it('ignores tabs inside quoted fields', () => {
    expect(detectDelimiter('"Name\tSurname",Amount,Date')).toBe(',');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Task 3 — Column detection
// ─────────────────────────────────────────────────────────────────────────────
describe('detectColumns', () => {
  it('maps standard English header', () => {
    const result = detectColumns(['Date', 'Description', 'Amount']);
    expect(result).not.toHaveProperty('kind');
    const map = result as ColumnMap;
    expect(map.date).toBe(0);
    expect(map.description).toBe(1);
    expect(map.amount).toBe(2);
  });
  it('maps Russian header', () => {
    const result = detectColumns(['дата', 'описание', 'сумма']);
    expect(result).not.toHaveProperty('kind');
    const map = result as ColumnMap;
    expect(map.date).toBe(0);
    expect(map.description).toBe(1);
    expect(map.amount).toBe(2);
  });
  it('maps Uzbek header', () => {
    const result = detectColumns(['sana', 'tavsif', 'summa']);
    expect(result).not.toHaveProperty('kind');
    const map = result as ColumnMap;
    expect(map.date).toBe(0);
    expect(map.description).toBe(1);
    expect(map.amount).toBe(2);
  });
  it('maps debit/credit split columns', () => {
    const result = detectColumns(['Date', 'Description', 'Debit', 'Credit', 'Currency']);
    expect(result).not.toHaveProperty('kind');
    const map = result as ColumnMap;
    expect(map.debit).toBe(2);
    expect(map.credit).toBe(3);
  });
  it('maps Russian debit/credit columns', () => {
    const result = detectColumns(['дата', 'описание', 'списание', 'зачисление', 'валюта']);
    expect(result).not.toHaveProperty('kind');
    const map = result as ColumnMap;
    expect(map.debit).toBe(2);
    expect(map.credit).toBe(3);
    expect(map.currency).toBe(4);
  });
  it('detects sign column', () => {
    const result = detectColumns(['Date', 'Description', 'Amount', 'type']);
    expect(result).not.toHaveProperty('kind');
    const map = result as ColumnMap;
    expect(map.sign).toBe(3);
  });
  it('ignores extra unknown columns', () => {
    const result = detectColumns(['Date', 'Description', 'Amount', 'Balance', 'Notes']);
    expect(result).not.toHaveProperty('kind');
  });
  it('returns NeedsColumnMapping when date is missing', () => {
    expect(detectColumns(['Description', 'Amount'])).toHaveProperty('kind', 'NeedsColumnMapping');
  });
  it('returns NeedsColumnMapping when description is missing', () => {
    expect(detectColumns(['Date', 'Amount'])).toHaveProperty('kind', 'NeedsColumnMapping');
  });
  it('returns NeedsColumnMapping when amount/debit/credit all missing', () => {
    expect(detectColumns(['Date', 'Description', 'Balance'])).toHaveProperty('kind', 'NeedsColumnMapping');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Task 4 — Date format detection
// ─────────────────────────────────────────────────────────────────────────────
describe('detectDateFormat', () => {
  it('detects YYYY-MM-DD', () => { expect(detectDateFormat(['2026-09-01'])).toBe('YYYY-MM-DD'); });
  it('detects YYYY-MM-DD with time', () => { expect(detectDateFormat(['2026-09-01 14:33'])).toBe('YYYY-MM-DD'); });
  it('detects DD.MM.YYYY', () => { expect(detectDateFormat(['01.09.2026'])).toBe('DD.MM.YYYY'); });
  it('detects DD.MM.YYYY with time', () => { expect(detectDateFormat(['01.09.2026 14:33:05'])).toBe('DD.MM.YYYY'); });
  it('detects DD/MM/YYYY from day > 12', () => { expect(detectDateFormat(['15/09/2026'])).toBe('DD/MM/YYYY'); });
  it('detects MM/DD/YYYY from month-position > 12', () => { expect(detectDateFormat(['09/15/2026'])).toBe('MM/DD/YYYY'); });
  it('returns NeedsDateFormatChoice when all digits ≤ 12', () => {
    expect(detectDateFormat(['01/09/2026', '03/07/2026'])).toHaveProperty('kind', 'NeedsDateFormatChoice');
  });
  it('detects D MMM YYYY', () => { expect(detectDateFormat(['1 Sep 2026'])).toBe('D MMM YYYY'); });
  it('detects D MMM YYYY with time', () => { expect(detectDateFormat(['1 Sep 2026 09:00'])).toBe('D MMM YYYY'); });
});

describe('parseDateToIso', () => {
  it('converts YYYY-MM-DD', () => { expect(parseDateToIso('2026-09-01', 'YYYY-MM-DD')).toBe('2026-09-01'); });
  it('converts YYYY-MM-DD with time', () => { expect(parseDateToIso('2026-09-01 14:33', 'YYYY-MM-DD')).toBe('2026-09-01'); });
  it('converts DD.MM.YYYY', () => { expect(parseDateToIso('01.09.2026', 'DD.MM.YYYY')).toBe('2026-09-01'); });
  it('converts DD.MM.YYYY with time', () => { expect(parseDateToIso('01.09.2026 14:33:05', 'DD.MM.YYYY')).toBe('2026-09-01'); });
  it('converts DD/MM/YYYY', () => { expect(parseDateToIso('15/09/2026', 'DD/MM/YYYY')).toBe('2026-09-15'); });
  it('converts MM/DD/YYYY', () => { expect(parseDateToIso('09/15/2026', 'MM/DD/YYYY')).toBe('2026-09-15'); });
  it('converts D MMM YYYY', () => { expect(parseDateToIso('1 Sep 2026', 'D MMM YYYY')).toBe('2026-09-01'); });
  it('returns null for bad date', () => { expect(parseDateToIso('not-a-date', 'YYYY-MM-DD')).toBeNull(); });
});

// ─────────────────────────────────────────────────────────────────────────────
// Task 5 — Amount format detection
// ─────────────────────────────────────────────────────────────────────────────
describe('detectAmountFormat', () => {
  it('detects point decimal', () => { expect(detectAmountFormat(['$12.99', '-$5.00']).decimalSep).toBe('.'); });
  it('detects comma decimal', () => { expect(detectAmountFormat(['12,99 €', '-5,00 €']).decimalSep).toBe(','); });
  it('comma thousands with point decimal', () => { expect(detectAmountFormat(['1,234.56']).decimalSep).toBe('.'); });
  it('period thousands with comma decimal', () => { expect(detectAmountFormat(['1.234,56']).decimalSep).toBe(','); });
  it('space thousands with comma decimal (UZS)', () => { expect(detectAmountFormat(['12 990,00 UZS']).decimalSep).toBe(','); });
  it('non-breaking-space thousands with comma decimal', () => {
    expect(detectAmountFormat([`1\u00A0234,56`]).decimalSep).toBe(',');
  });
  it('defaults to point for integer amounts', () => { expect(detectAmountFormat(['1500', '200']).decimalSep).toBe('.'); });
  // Logic fix 1: majority vote — mixed file with comma-thousands before point-decimal
  it('["1,500", "12.99"] → point decimal (majority vote)', () => {
    expect(detectAmountFormat(['1,500', '12.99']).decimalSep).toBe('.');
  });
  it('["1.500", "12,99"] → comma decimal (majority vote)', () => {
    expect(detectAmountFormat(['1.500', '12,99']).decimalSep).toBe(',');
  });
});

describe('parseAmountToMinorUnits', () => {
  it('parses $12.99 as 1299', () => { expect(parseAmountToMinorUnits('$12.99', '.', false)).toBe(1299); });
  it('parses -$12.99 as -1299', () => { expect(parseAmountToMinorUnits('-$12.99', '.', false)).toBe(-1299); });
  it('parses comma-decimal 12,99 as 1299', () => { expect(parseAmountToMinorUnits('12,99', ',', false)).toBe(1299); });
  it('strips non-breaking-space thousands', () => {
    expect(parseAmountToMinorUnits(`12\u00A0990,00`, ',', false)).toBe(1299000);
  });
  it('strips apostrophe thousands', () => { expect(parseAmountToMinorUnits("1'234.56", '.', false)).toBe(123456); });
  it('negates when asked', () => { expect(parseAmountToMinorUnits('12.99', '.', true)).toBe(-1299); });
  it('returns NaN for empty string', () => { expect(parseAmountToMinorUnits('', '.', false)).toBeNaN(); });
  // Logic fix 4: strict parsing — trailing junk
  it('returns NaN for trailing junk (12.99abc)', () => {
    expect(parseAmountToMinorUnits('12.99abc', '.', false)).toBeNaN();
  });
  // Logic fix 4: parentheses negatives
  it('parses (12.99) as -1299', () => { expect(parseAmountToMinorUnits('(12.99)', '.', false)).toBe(-1299); });
  // Logic fix 5: extended currency markings
  it('strips ₽ rouble symbol', () => { expect(parseAmountToMinorUnits('₽12,99', ',', false)).toBe(1299); });
  it('strips руб. text', () => { expect(parseAmountToMinorUnits('12,99 руб.', ',', false)).toBe(1299); });
  it('strips сум text', () => { expect(parseAmountToMinorUnits("12 990,00 сум", ',', false)).toBe(1299000); });
});

// ─────────────────────────────────────────────────────────────────────────────
// Task 6 — Descriptor normalisation
// ─────────────────────────────────────────────────────────────────────────────
describe('normaliseDescriptor', () => {
  it('strips PAYPAL * prefix', () => { expect(normaliseDescriptor('PAYPAL *GRIMBYTE CLOUD')).toBe('Grimbyte Cloud'); });
  it('strips SQ * prefix and city+country', () => { expect(normaliseDescriptor('SQ *HAUNT COFFEE LONDON GB')).toBe('Haunt Coffee'); });
  it('strips trailing reference number', () => { expect(normaliseDescriptor('GRIMBYTE CLOUD 4829301')).toBe('Grimbyte Cloud'); });
  it('collapses spaces', () => { expect(normaliseDescriptor('  CRYPT  FITNESS  ')).toBe('Crypt Fitness'); });
  it('handles empty string', () => { expect(normaliseDescriptor('')).toBe(''); });
  it('is idempotent on already-normalised string', () => {
    const once = normaliseDescriptor('GRIMBYTE CLOUD 4829301');
    expect(normaliseDescriptor(once)).toBe(once);
  });

  // Review item 8: a trailing country code is stripped only after a city token
  // or when the descriptor has at least 3 tokens.
  it('keeps "TV" in a two-token name: HOLLOW TV is not "Hollow"', () => {
    expect(normaliseDescriptor('HOLLOW TV')).toBe('Hollow Tv');
  });
  it('strips a country code after a city token (two tokens)', () => {
    expect(normaliseDescriptor('LONDON GB')).toBe('London');
  });
  it('strips a country code when there are at least 3 tokens', () => {
    expect(normaliseDescriptor('HAUNT COFFEE GB')).toBe('Haunt Coffee');
  });
  it('strips city and country together', () => {
    expect(normaliseDescriptor('GRIMBYTE CLOUD LONDON GB')).toBe('Grimbyte Cloud');
  });
  it('still keeps a two-token name that ends in a non-country word', () => {
    expect(normaliseDescriptor('WRAITH READS')).toBe('Wraith Reads');
  });
  it('HOLLOW TV is stable when normalised twice', () => {
    const once = normaliseDescriptor('HOLLOW TV');
    expect(normaliseDescriptor(once)).toBe(once);
  });
});

describe('normaliseDescriptor PBT-3 idempotency', () => {
  it('normalising twice equals normalising once for any string', () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 80 }), (s) => {
        expect(normaliseDescriptor(normaliseDescriptor(s))).toBe(normaliseDescriptor(s));
      }),
      { numRuns: 200 },
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Task 7 — Row parser
// ─────────────────────────────────────────────────────────────────────────────
describe('parseRow', () => {
  const baseMap: ColumnMap = { date: 0, description: 1, amount: 2 };

  it('parses a valid row', () => {
    const result = parseRow(['2026-01-15', 'GRIMBYTE CLOUD', '-1299'], baseMap, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '');
    expect(result).toMatchObject({ date: '2026-01-15', amount: -129900, currency: 'USD' });
  });
  it('strips time from date', () => {
    const result = parseRow(['2026-01-15 14:33', 'GRIMBYTE CLOUD', '-12.99'], baseMap, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '');
    expect(result).toMatchObject({ date: '2026-01-15' });
  });
  it('returns ParseError for bad date', () => {
    const result = parseRow(['not-a-date', 'GRIMBYTE CLOUD', '-12.99'], baseMap, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '');
    expect(result).toHaveProperty('reason');
    expect((result as { reason: string }).reason).toMatch(/date/i);
  });
  it('returns ParseError for bad amount', () => {
    const result = parseRow(['2026-01-15', 'GRIMBYTE CLOUD', 'not-a-number'], baseMap, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '');
    expect(result).toHaveProperty('reason');
    expect((result as { reason: string }).reason).toMatch(/amount/i);
  });
  it('returns ParseError for too few cells', () => {
    const result = parseRow(['2026-01-15'], baseMap, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '');
    expect(result).toHaveProperty('reason');
  });
  it('debit column → negative amount', () => {
    const map: ColumnMap = { date: 0, description: 1, debit: 2, credit: 3 };
    expect(parseRow(['2026-01-15', 'GRIMBYTE CLOUD', '12.99', ''], map, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '')).toMatchObject({ amount: -1299 });
  });
  it('credit column → positive amount', () => {
    const map: ColumnMap = { date: 0, description: 1, debit: 2, credit: 3 };
    expect(parseRow(['2026-01-15', 'REFUND GRIMBYTE', '', '12.99'], map, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '')).toMatchObject({ amount: 1299 });
  });
  it('sign column DR → negative', () => {
    const map: ColumnMap = { date: 0, description: 1, amount: 2, sign: 3 };
    expect(parseRow(['2026-01-15', 'GRIMBYTE CLOUD', '12.99', 'DR'], map, 'YYYY-MM-DD', '.', 'fromColumn', 1, 'USD', '')).toMatchObject({ amount: -1299 });
  });
  it('sign column CR → positive', () => {
    const map: ColumnMap = { date: 0, description: 1, amount: 2, sign: 3 };
    expect(parseRow(['2026-01-15', 'REFUND GRIMBYTE', '12.99', 'CR'], map, 'YYYY-MM-DD', '.', 'fromColumn', 1, 'USD', '')).toMatchObject({ amount: 1299 });
  });
  it('amountSign negate flips positive to negative', () => {
    expect(parseRow(['2026-01-15', 'GRIMBYTE CLOUD', '12.99'], baseMap, 'YYYY-MM-DD', '.', 'negate', 1, 'USD', '')).toMatchObject({ amount: -1299 });
  });
  it('sets pending flag', () => {
    expect(parseRow(['2026-01-15', 'PENDING: GRIMBYTE', '-12.99'], baseMap, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '')).toMatchObject({ pending: true });
  });
  it('sets refund flag', () => {
    expect(parseRow(['2026-01-15', 'REFUND GRIMBYTE', '12.99'], baseMap, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '')).toMatchObject({ refund: true });
  });
  it('parses dollar-prefixed amount', () => {
    expect(parseRow(['2026-01-15', 'GRIMBYTE CLOUD', '-$12.99'], baseMap, 'YYYY-MM-DD', '.', 'keep', 1, 'USD', '')).toMatchObject({ amount: -1299 });
  });
  it('parses amount with UZS code and space thousands', () => {
    const map: ColumnMap = { date: 0, description: 1, debit: 2, credit: 3 };
    expect(parseRow(['2026-01-15', 'DUNGEON', '12 990,00 UZS'], map, 'YYYY-MM-DD', ',', 'keep', 1, 'UZS', '')).toMatchObject({ amount: -1299000 });
  });
  // Logic fix 3: originalAmount sign matches main amount sign
  it('originalAmount has same sign as amount when sign column is DR', () => {
    const map: ColumnMap = { date: 0, description: 1, amount: 2, sign: 3, originalAmount: 4, originalCurrency: 5 };
    const result = parseRow(['2026-01-15', 'GRIMBYTE', '14.23', 'DR', '16.99', 'USD'], map, 'YYYY-MM-DD', '.', 'fromColumn', 1, 'GBP', '');
    expect(result).toMatchObject({ amount: -1423, originalAmount: -1699 });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Task 8 — Orchestrator
// ─────────────────────────────────────────────────────────────────────────────
describe('parseCsv — dialect fixtures', () => {
  it('dialect 1: comma, ISO+time, $ prefix, signed', () => {
    const ok = assertSuccess(parseCsv(fixture1));
    expect(ok.errors).toHaveLength(0);
    expect(ok.transactions.length).toBeGreaterThanOrEqual(13);
    expect(txn(ok, 0).date).toBe('2026-01-15');
    expect(txn(ok, 0).amount).toBe(-1299);
    expect(txn(ok, 0).currency).toBe('USD');
    expect(ok.transactions.some((t) => t.pending)).toBe(true);
    expect(ok.transactions.some((t) => t.refund)).toBe(true);
  });

  it('dialect 2: semicolon, Russian headers, DD.MM.YYYY, decimal comma, NBSP thousands', () => {
    const ok = assertSuccess(parseCsv(fixture2));
    expect(ok.errors).toHaveLength(0);
    expect(ok.transactions.length).toBeGreaterThanOrEqual(13);
    expect(txn(ok, 0).amount).toBe(-1299000);
    expect(txn(ok, 0).currency).toBe('RUB');
    expect(ok.transactions.some((t) => t.pending)).toBe(true);
    expect(ok.transactions.some((t) => t.refund)).toBe(true);
  });

  it('dialect 3: tab, 5-line preamble, DD/MM/YYYY with day > 12', () => {
    const ok = assertSuccess(parseCsv(fixture3));
    expect(ok.errors).toHaveLength(0);
    expect(ok.transactions.length).toBeGreaterThanOrEqual(13);
    expect(txn(ok, 0).date).toBe('2026-01-15');
    expect(ok.transactions.some((t) => t.pending)).toBe(true);
    expect(ok.transactions.some((t) => t.refund)).toBe(true);
  });

  it('dialect 4: multicurrency, originalAmount/originalCurrency populated', () => {
    const ok = assertSuccess(parseCsv(fixture4));
    expect(ok.errors).toHaveLength(0);
    expect(txn(ok, 0).originalAmount).toBeDefined();
    expect(txn(ok, 0).originalCurrency).toBe('USD');
    expect(txn(ok, 0).currency).toBe('GBP');
    // Logic fix 3: originalAmount should be negative (same sign as amount)
    expect(txn(ok, 0).originalAmount).toBeLessThan(0);
  });
});

describe('parseCsv — edge cases', () => {
  it('strips BOM', () => {
    const ok = assertSuccess(parseCsv('\uFEFFDate,Description,Amount\n2026-01-15,GRIMBYTE,-12.99\n'));
    expect(ok.transactions).toHaveLength(1);
  });

  it('returns NeedsColumnMapping when date column missing', () => {
    expect(parseCsv('Foo,Bar,Amount\n2026-01-15,GRIMBYTE,-12.99\n').kind).toBe('NeedsColumnMapping');
  });

  it('returns NeedsDateFormatChoice for all-ambiguous dates', () => {
    expect(parseCsv('Date,Description,Amount\n01/09/2026,GRIMBYTE,-12.99\n03/07/2026,HAUNT,-9.99\n').kind).toBe('NeedsDateFormatChoice');
  });

  it('returns NeedsSignChoice when all amounts are positive', () => {
    expect(parseCsv('Date,Description,Amount\n2026-01-15,GRIMBYTE,12.99\n2026-02-15,GRIMBYTE,12.99\n').kind).toBe('NeedsSignChoice');
  });

  it('re-call with amountSign negate resolves NeedsSignChoice', () => {
    const ok = assertSuccess(parseCsv('Date,Description,Amount\n2026-01-15,GRIMBYTE,12.99\n2026-02-15,GRIMBYTE,12.99\n', { amountSign: 'negate' }));
    expect(txn(ok, 0).amount).toBe(-1299);
  });

  it('sign column DR/CR overrides amount sign detection', () => {
    const ok = assertSuccess(parseCsv('Date,Description,Amount,type\n2026-01-15,GRIMBYTE,12.99,DR\n2026-02-15,REFUND,12.99,CR\n'));
    expect(txn(ok, 0).amount).toBe(-1299);
    expect(txn(ok, 1).amount).toBe(1299);
  });

  it('records ParseError for bad row without dropping others', () => {
    const ok = assertSuccess(parseCsv('Date,Description,Amount\n2026-01-15,GRIMBYTE,-12.99\nnot-a-date,HAUNT,-9.99\n2026-03-15,SPECTER,-4.99\n'));
    expect(ok.transactions).toHaveLength(2);
    expect(ok.errors).toHaveLength(1);
    expect(ok.errors[0].reason).toMatch(/date/i);
  });

  it('handles CRLF line endings', () => {
    const ok = assertSuccess(parseCsv('Date,Description,Amount\r\n2026-01-15,GRIMBYTE,-12.99\r\n'));
    expect(ok.transactions).toHaveLength(1);
  });

  // Logic fix 2: preamble line "Statement date: 01.06.2026" must NOT be taken as header
  it('skips preamble line containing "date" as a word in prose', () => {
    const csv = [
      '# SYNTHETIC',
      'Account: Fictional Bank',
      'Statement date: 01.06.2026',
      'Date,Description,Amount',
      '2026-01-15,GRIMBYTE,-12.99',
    ].join('\n');
    const ok = assertSuccess(parseCsv(csv));
    expect(ok.transactions).toHaveLength(1);
    expect(txn(ok, 0).date).toBe('2026-01-15');
  });

  // Logic fix 4: strict parsing rejects trailing junk
  it('records ParseError for amount with trailing junk', () => {
    const ok = assertSuccess(parseCsv('Date,Description,Amount\n2026-01-15,GRIMBYTE,-12.99abc\n2026-02-15,HAUNT,-9.99\n'));
    expect(ok.errors).toHaveLength(1);
    expect(ok.transactions).toHaveLength(1);
  });

  // Logic fix 4: parentheses negatives are accepted
  it('parses parentheses-negative amount (12.99) as -1299', () => {
    const ok = assertSuccess(parseCsv('Date,Description,Amount\n2026-01-15,GRIMBYTE,(12.99)\n2026-02-15,GRIMBYTE,(45.00)\n', { amountSign: 'keep' }));
    expect(txn(ok, 0).amount).toBe(-1299);
  });

  // Logic fix 5: ₽ symbol stripped
  it('parses amounts with ₽ symbol', () => {
    const csv = 'дата;описание;сумма\n15.01.2026;ГРИМБАЙТ;-₽12,99\n16.01.2026;ХАУНТ;-₽9,99\n';
    const ok = assertSuccess(parseCsv(csv));
    expect(txn(ok, 0).amount).toBe(-1299);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PBT-1 — Row count and sum preservation
// ─────────────────────────────────────────────────────────────────────────────

type Dialect = { delimiter: ',' | ';' | '\t'; dateFormat: 'YYYY-MM-DD' | 'DD.MM.YYYY' | 'D MMM YYYY'; decimalSep: '.' | ',' };
interface TxnSpec { date: string; amount: number; desc: string }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(date: string, format: Dialect['dateFormat']): string {
  const [y, m, d] = date.split('-');
  if (!y || !m || !d) return date;
  if (format === 'YYYY-MM-DD') return `${y}-${m}-${d}`;
  if (format === 'DD.MM.YYYY') return `${d}.${m}.${y}`;
  return `${parseInt(d, 10)} ${MONTHS[parseInt(m, 10) - 1] ?? 'Jan'} ${y}`;
}

function formatAmount(amount: number, decimalSep: '.' | ','): string {
  const abs = Math.abs(amount);
  const major = Math.floor(abs / 100);
  const minor = String(abs % 100).padStart(2, '0');
  const dec = decimalSep === '.' ? '.' : ',';
  const val = `${major}${dec}${minor}`;
  return amount < 0 ? `-${val}` : val;
}

function serialiseToCsv(txns: TxnSpec[], dialect: Dialect): string {
  const { delimiter: d, dateFormat, decimalSep } = dialect;
  const header = `Date${d}Description${d}Amount`;
  const rows = txns.map((t) => {
    const dateStr = formatDate(t.date, dateFormat);
    const amtStr = formatAmount(t.amount, decimalSep);
    const desc = t.desc.includes(d) ? `"${t.desc}"` : t.desc;
    // Quote amount when decimal separator equals delimiter to avoid ambiguous parsing
    const amt = amtStr.includes(d) ? `"${amtStr}"` : amtStr;
    return `${dateStr}${d}${desc}${d}${amt}`;
  });
  return [header, ...rows, ''].join('\n');
}

function dataRowCount(csv: string): number {
  const lines = csv.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'));
  return Math.max(0, lines.length - 1);
}

function sumAmounts(txns: { amount: number }[]): number {
  return txns.reduce((s, t) => s + t.amount, 0);
}

const arbitraryDate = fc.tuple(
  fc.integer({ min: 2020, max: 2026 }),
  fc.integer({ min: 1, max: 12 }),
  fc.integer({ min: 1, max: 28 }),
).map(([y, m, d]) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);

// Descriptors must not contain delimiter chars; use uppercase alphanum only
const arbitraryDesc = fc.stringMatching(/^[A-Z][A-Z0-9]{2,10}$/).filter((s) => s.length >= 3);
const arbitraryAmount = fc.integer({ min: -999999, max: -100 });

const arbitraryTxnSpec: fc.Arbitrary<TxnSpec> = fc.record({
  date: arbitraryDate,
  amount: arbitraryAmount,
  desc: arbitraryDesc,
});

const arbitraryDialect: fc.Arbitrary<Dialect> = fc.record({
  delimiter: fc.constantFrom<',' | ';' | '\t'>(',', ';', '\t'),
  dateFormat: fc.constantFrom<'YYYY-MM-DD' | 'DD.MM.YYYY' | 'D MMM YYYY'>('YYYY-MM-DD', 'DD.MM.YYYY', 'D MMM YYYY'),
  decimalSep: fc.constantFrom<'.' | ','>('.', ','),
});

describe('PBT-1 — row count and sum preservation', () => {
  it('preserves row count and sum for generated statements', () => {
    fc.assert(
      fc.property(
        fc.array(arbitraryTxnSpec, { minLength: 1, maxLength: 20 }),
        arbitraryDialect,
        (txns, dialect) => {
          const csv = serialiseToCsv(txns, dialect);
          const result = parseCsv(csv);
          fc.pre(result.kind === 'ParseSuccess');
          const ok = result;
          expect(ok.transactions.length + ok.errors.length).toBe(dataRowCount(csv));
          expect(sumAmounts(ok.transactions)).toBe(txns.reduce((s, t) => s + t.amount, 0));
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PBT-2 — Round-trip fidelity
// ─────────────────────────────────────────────────────────────────────────────
describe('PBT-2 — round-trip fidelity', () => {
  it('round-trips date, amount, rawDescriptor through any supported dialect', () => {
    fc.assert(
      fc.property(
        fc.array(arbitraryTxnSpec, { minLength: 1, maxLength: 10 }),
        arbitraryDialect,
        (txns, dialect) => {
          const csv = serialiseToCsv(txns, dialect);
          const result = parseCsv(csv);
          fc.pre(result.kind === 'ParseSuccess');
          const ok = result;
          fc.pre(ok.errors.length === 0);
          for (let i = 0; i < txns.length; i++) {
            const orig = txns[i];
            const parsed = ok.transactions[i];
            if (!orig || !parsed) continue;
            expect(parsed.date).toBe(orig.date);
            expect(parsed.amount).toBe(orig.amount);
            expect(parsed.rawDescriptor).toBe(orig.desc);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});
