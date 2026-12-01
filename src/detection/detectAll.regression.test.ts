/**
 * detectAll.regression.test.ts
 * One regression test group per bug found in the independent review of the
 * monster detector. Item numbers match the review.
 */

import { describe, it, expect } from 'vitest';
import { detectAll } from './detectAll.js';
import { detectDoppelgangers } from './detectDoppelganger.js';
import type { Transaction } from '../parser/types.js';
import type { RecurringCharge } from './types.js';

function mkTxn(
  date: string,
  amount: number,
  normalised: string,
  extra: Partial<Transaction> = {},
): Transaction {
  return {
    date,
    amount,
    currency: 'USD',
    normalisedDescriptor: normalised,
    rawDescriptor: normalised.toUpperCase(),
    pending: false,
    refund: false,
    sourceLine: 1,
    ...extra,
  };
}

function series(normalised: string, amount: number, dates: string[]): Transaction[] {
  return dates.map((d, i) => mkTxn(d, amount, normalised, { sourceLine: i + 1 }));
}

function types(g: RecurringCharge): string[] {
  return g.monsters.map((m) => m.type);
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v);
  }
  return value;
}

// ─────────────────────────────────────────────────────────────────────────────
describe('item 1 — a missed charge continues the series; Doppelgangers must overlap', () => {
  it('one missing month stays one series and is not a Doppelganger', () => {
    const rows = series('Vexa Play', -1299, [
      '2026-01-15', '2026-02-15', '2026-04-15', '2026-05-15', '2026-06-15',
    ]);
    const groups = detectAll(rows);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.interval).toBe('monthly');
    expect(groups[0]?.transactions).toHaveLength(5);
    expect(types(groups[0])).not.toContain('Doppelganger');
  });

  it('two missing months (3x gap) still continue the series', () => {
    const rows = series('Vexa Play', -1299, ['2026-01-15', '2026-02-15', '2026-05-15', '2026-06-15']);
    const groups = detectAll(rows);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.transactions).toHaveLength(4);
  });

  it('a 4x gap ends the series', () => {
    const rows = series('Vexa Play', -1299, ['2026-01-15', '2026-02-15', '2026-06-15']);
    const groups = detectAll(rows);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.transactions).toHaveLength(2);
  });

  it('quarterly charges are not turned into a monthly series by the 3x rule', () => {
    const rows = series('Dungeon Quarterly', -2999, ['2026-02-24', '2026-05-25', '2026-08-24', '2026-11-24']);
    expect(detectAll(rows)).toHaveLength(0);
  });

  it('series that do not overlap in time (cancel, then resubscribe) are not Doppelgangers', () => {
    const rows = [
      ...series('Vexa Play', -1299, ['2026-01-15', '2026-02-15', '2026-03-15']),
      ...series('Vexa Play', -1299, ['2026-08-15', '2026-09-15', '2026-10-15']),
    ];
    const groups = detectAll(rows);
    expect(groups).toHaveLength(2);
    for (const g of groups) expect(types(g)).not.toContain('Doppelganger');
  });

  it('overlapping series of one merchant are Doppelgangers of each other', () => {
    const rows = [
      ...series('Vexa Play', -1299, ['2026-01-15', '2026-02-15', '2026-03-15']),
      ...series('Vexa Play', -1299, ['2026-01-28', '2026-02-28', '2026-03-28']),
    ];
    const groups = detectAll(rows);
    expect(groups).toHaveLength(2);
    const [a, b] = groups as [RecurringCharge, RecurringCharge];
    expect(types(a)).toContain('Doppelganger');
    expect(a.doppelgangerIds).toEqual([b.id]);
    expect(b.doppelgangerIds).toEqual([a.id]);
  });

  it('alias-mapped services only link when active in the same period', () => {
    const apart = [
      ...series('Grimbyte Cloud', -999, ['2026-01-01', '2026-02-01', '2026-03-01']),
      ...series('Grimbyte Storage', -499, ['2026-08-01', '2026-09-01', '2026-10-01']),
    ];
    for (const g of detectAll(apart)) expect(types(g)).not.toContain('Doppelganger');

    const together = [
      ...series('Grimbyte Cloud', -999, ['2026-01-01', '2026-02-01', '2026-03-01']),
      ...series('Grimbyte Storage', -499, ['2026-02-10', '2026-03-10', '2026-04-10']),
    ];
    for (const g of detectAll(together)) expect(types(g)).toContain('Doppelganger');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('item 3 — Ghost uses the raw descriptors', () => {
  it('"PMT 009182" is a Ghost (3 letters, 6 digits) even though normalisation strips the digits', () => {
    const rows = ['2026-01-01', '2026-02-01', '2026-03-01'].map((d, i) =>
      mkTxn(d, -499, 'Pmt', { rawDescriptor: 'PMT 009182', sourceLine: i + 1 }),
    );
    const [g] = detectAll(rows);
    expect(g?.monsters.find((m) => m.type === 'Ghost')?.ghostNote).toBe(
      'Unknown recurring charge — check it.',
    );
  });

  it('a readable three-letter name ("VEX") is not a Ghost', () => {
    const rows = series('Vex', -499, ['2026-01-01', '2026-02-01', '2026-03-01']);
    const [g] = detectAll(rows);
    expect(g).toBeDefined();
    expect(types(g)).not.toContain('Ghost');
  });

  it('one readable raw descriptor keeps the group from being a Ghost', () => {
    const rows = [
      mkTxn('2026-01-01', -499, 'Pmt', { rawDescriptor: 'PMT 009182', sourceLine: 1 }),
      mkTxn('2026-02-01', -499, 'Pmt', { rawDescriptor: 'PMT 009182', sourceLine: 2 }),
      mkTxn('2026-03-01', -499, 'Pmt', { rawDescriptor: 'PMT', sourceLine: 3 }),
    ];
    const [g] = detectAll(rows);
    expect(types(g)).not.toContain('Ghost');
  });

  it('wording never says fraud', () => {
    const rows = ['2026-01-01', '2026-02-01'].map((d) =>
      mkTxn(d, -499, 'Pp', { rawDescriptor: 'PP*8837XQ' }),
    );
    const [g] = detectAll(rows);
    const note = g?.monsters.find((m) => m.type === 'Ghost')?.ghostNote ?? '';
    expect(note).not.toMatch(/fraud/i);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('item 4 — same-day double billing', () => {
  const rows = [
    mkTxn('2026-01-15', -1299, 'Vexa Play', { sourceLine: 1 }),
    mkTxn('2026-02-15', -1299, 'Vexa Play', { sourceLine: 2 }),
    mkTxn('2026-02-15', -1299, 'Vexa Play', { sourceLine: 3 }),
    mkTxn('2026-03-15', -1299, 'Vexa Play', { sourceLine: 4 }),
  ];

  it('marks the group as a Doppelganger with the double-charge date', () => {
    const [g] = detectAll(rows);
    const monster = g?.monsters.find((m) => m.type === 'Doppelganger');
    expect(monster).toBeDefined();
    expect(monster?.doubleChargeDates).toEqual(['2026-02-15']);
    expect(monster?.doppelgangerIds).toEqual([]);
  });

  it('keeps both rows visible in the group and does not double the annual cost', () => {
    const groups = detectAll(rows);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.transactions.filter((t) => t.date === '2026-02-15')).toHaveLength(2);
    expect(groups[0]?.annualCost).toBe(1299 * 12);
  });

  it('a normal series has no double-charge monster', () => {
    const [g] = detectAll(series('Vexa Play', -1299, ['2026-01-15', '2026-02-15', '2026-03-15']));
    expect(types(g)).not.toContain('Doppelganger');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('item 5 — deterministic output order', () => {
  const rows = [
    ...series('Cheap Thing', -500, ['2026-01-05', '2026-02-05', '2026-03-05']),
    ...series('Crypt Gym', -4500, ['2026-01-20', '2026-02-20', '2026-03-20']),
    ...series('Wraith Reads', -1399, ['2026-01-11', '2026-02-11', '2026-03-11']),
  ];

  it('sorts by annualCost descending', () => {
    expect(detectAll(rows).map((g) => g.merchant)).toEqual(['Crypt Gym', 'Wraith Reads', 'Cheap Thing']);
  });

  it('gives the same order for reversed input rows', () => {
    expect(detectAll([...rows].reverse()).map((g) => g.id)).toEqual(detectAll(rows).map((g) => g.id));
  });

  it('breaks annualCost ties by id', () => {
    const tied = [
      ...series('Alpha Plus', -1000, ['2026-01-05', '2026-02-05', '2026-03-05']),
      ...series('Beta Plus', -1000, ['2026-01-06', '2026-02-06', '2026-03-06']),
    ];
    const ids = detectAll(tied).map((g) => g.id);
    expect(ids).toEqual([...ids].sort());
    expect(detectAll([...tied].reverse()).map((g) => g.id)).toEqual(ids);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('item 6 — refunds attach to the right group', () => {
  const gym = series('Crypt Fitness', -4500, ['2026-01-20', '2026-02-20', '2026-03-20']);

  it('strips the refund word and attaches to the same merchant', () => {
    const refund = mkTxn('2026-03-25', 4500, 'Refund Crypt Fitness', { refund: true, sourceLine: 9 });
    const [g] = detectAll([...gym, refund]);
    expect(g?.merchant).toBe('Crypt Fitness');
    expect(g?.relatedRefunds).toHaveLength(1);
    expect(g?.relatedRefunds[0]?.date).toBe('2026-03-25');
  });

  it('strips Russian "возврат"', () => {
    const refund = mkTxn('2026-03-25', 4500, 'Возврат Crypt Fitness', { refund: true, sourceLine: 9 });
    const [g] = detectAll([...gym, refund]);
    expect(g?.relatedRefunds).toHaveLength(1);
  });

  it('attaches to the group with the closest earlier charge', () => {
    const rows = [
      ...series('Vexa Play', -1299, ['2026-01-15', '2026-02-15', '2026-03-15']),
      ...series('Vexa Play', -1299, ['2026-01-28', '2026-02-28', '2026-03-28']),
      mkTxn('2026-03-30', 1299, 'Refund Vexa Play', { refund: true, sourceLine: 9 }),
    ];
    const groups = detectAll(rows);
    const target = groups.find((g) => g.relatedRefunds.length === 1);
    expect(target?.transactions.some((t) => t.date === '2026-03-28')).toBe(true);
    expect(groups.filter((g) => g.relatedRefunds.length > 0)).toHaveLength(1);
  });

  it('does not attach a refund that predates every charge', () => {
    const refund = mkTxn('2026-01-01', 4500, 'Refund Crypt Fitness', { refund: true, sourceLine: 9 });
    const [g] = detectAll([...gym, refund]);
    expect(g?.relatedRefunds).toHaveLength(0);
  });

  it('does not attach across currencies', () => {
    const refund = mkTxn('2026-03-25', 4500, 'Refund Crypt Fitness', {
      refund: true,
      currency: 'EUR',
      sourceLine: 9,
    });
    const [g] = detectAll([...gym, refund]);
    expect(g?.relatedRefunds).toHaveLength(0);
  });

  it('does not change annualCost', () => {
    const refund = mkTxn('2026-03-25', 4500, 'Refund Crypt Fitness', { refund: true, sourceLine: 9 });
    const [g] = detectAll([...gym, refund]);
    expect(g?.annualCost).toBe(4500 * 12);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('item 7 — doppelgangerIds is spelled doppelgangerIds', () => {
  it('never exposes the old misspelling', () => {
    const rows = [
      ...series('Vexa Play', -1299, ['2026-01-15', '2026-02-15', '2026-03-15']),
      ...series('Vexa Play', -1299, ['2026-01-28', '2026-02-28', '2026-03-28']),
    ];
    for (const g of detectAll(rows)) {
      expect(g.doppelgangerIds).toBeDefined();
      expect('dopplegangerIds' in g).toBe(false);
      for (const m of g.monsters) expect('dopplegangerIds' in m).toBe(false);
    }
  });
});

// ─────────────────────────────────────────────────────────────────────────────
describe('no mutation of inputs', () => {
  const rows = [
    ...series('Vexa Play', -1299, ['2026-01-15', '2026-02-15', '2026-03-15']),
    ...series('Vexa Play', -1299, ['2026-01-28', '2026-02-28', '2026-03-28']),
    mkTxn('2026-03-30', 1299, 'Refund Vexa Play', { refund: true, sourceLine: 9 }),
    mkTxn('2026-01-03', -799, 'Haunt Stream', { originalAmount: -799, originalCurrency: 'USD' }),
    mkTxn('2026-02-03', -899, 'Haunt Stream', { originalAmount: -899, originalCurrency: 'USD' }),
    mkTxn('2026-03-03', -999, 'Haunt Stream', { originalAmount: -999, originalCurrency: 'USD' }),
  ];

  it('detectAll works on deeply frozen rows and leaves them unchanged', () => {
    const before = JSON.stringify(rows);
    deepFreeze(rows);
    expect(() => detectAll(rows)).not.toThrow();
    expect(JSON.stringify(rows)).toBe(before);
  });

  it('detectDoppelgangers works on frozen charges and returns new objects', () => {
    const charges = detectAll(rows);
    const frozen = deepFreeze(JSON.parse(JSON.stringify(charges)) as RecurringCharge[]);
    const result = detectDoppelgangers(frozen);
    expect(result).not.toBe(frozen);
    expect(JSON.stringify(frozen)).toBe(JSON.stringify(charges));
  });
});
