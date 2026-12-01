import { describe, it, expect } from 'vitest';
import { detectDoppelgangers, findDoubleChargeDates } from './detectDoppelganger.js';
import type { RecurringCharge } from './types.js';
import type { Transaction } from '../parser/types.js';

function mkTxn(date: string, amount: number, desc: string): Transaction {
  return {
    date,
    amount,
    currency: 'USD',
    normalisedDescriptor: desc,
    rawDescriptor: desc,
    pending: false,
    refund: false,
    sourceLine: 1,
  };
}

function mkCharge(id: string, merchant: string, txns: Transaction[]): RecurringCharge {
  const latest = txns[txns.length - 1];
  const latestAmount = latest ? latest.amount : 0;
  return {
    id,
    merchant,
    interval: 'monthly',
    transactions: txns,
    latestAmount,
    currency: 'USD',
    annualCost: Math.abs(latestAmount) * 12,
    monsters: [],
    relatedRefunds: [],
  };
}

const isDoppel = (c: RecurringCharge | undefined): boolean =>
  !!c && c.monsters.some((m) => m.type === 'Doppelganger');

describe('detectDoppelgangers', () => {
  it('two overlapping groups of the same merchant → both flagged and linked', () => {
    const c1 = mkCharge('id1', 'Grimbyte Cloud', [
      mkTxn('2026-01-15', -1299, 'Grimbyte Cloud'),
      mkTxn('2026-02-15', -1299, 'Grimbyte Cloud'),
    ]);
    const c2 = mkCharge('id2', 'Grimbyte Cloud', [
      mkTxn('2026-01-28', -1299, 'Grimbyte Cloud'),
      mkTxn('2026-02-28', -1299, 'Grimbyte Cloud'),
    ]);
    const result = detectDoppelgangers([c1, c2]);
    const r1 = result.find((c) => c.id === 'id1');
    const r2 = result.find((c) => c.id === 'id2');
    expect(isDoppel(r1)).toBe(true);
    expect(isDoppel(r2)).toBe(true);
    expect(r1?.doppelgangerIds).toEqual(['id2']);
    expect(r2?.doppelgangerIds).toEqual(['id1']);
  });

  it('same merchant but one series ends before the other starts → not a Doppelganger', () => {
    const c1 = mkCharge('id1', 'Grimbyte Cloud', [
      mkTxn('2026-01-15', -1299, 'Grimbyte Cloud'),
      mkTxn('2026-02-15', -1299, 'Grimbyte Cloud'),
    ]);
    const c2 = mkCharge('id2', 'Grimbyte Cloud', [
      mkTxn('2026-06-15', -1299, 'Grimbyte Cloud'),
      mkTxn('2026-07-15', -1299, 'Grimbyte Cloud'),
    ]);
    const result = detectDoppelgangers([c1, c2]);
    expect(result.some((c) => isDoppel(c))).toBe(false);
  });

  it('series that only touch on one day still overlap', () => {
    const c1 = mkCharge('id1', 'Grimbyte Cloud', [
      mkTxn('2026-01-15', -1299, 'Grimbyte Cloud'),
      mkTxn('2026-02-15', -1299, 'Grimbyte Cloud'),
    ]);
    const c2 = mkCharge('id2', 'Grimbyte Cloud', [
      mkTxn('2026-02-15', -999, 'Grimbyte Cloud'),
      mkTxn('2026-03-15', -999, 'Grimbyte Cloud'),
    ]);
    expect(detectDoppelgangers([c1, c2]).every((c) => isDoppel(c))).toBe(true);
  });

  it('two groups via alias map that overlap → linked', () => {
    const c1 = mkCharge('id1', 'Grimbyte Cloud', [
      mkTxn('2026-01-01', -999, 'Grimbyte Cloud'),
      mkTxn('2026-02-01', -999, 'Grimbyte Cloud'),
    ]);
    const c2 = mkCharge('id2', 'Grimbyte Storage', [
      mkTxn('2026-01-01', -499, 'Grimbyte Storage'),
      mkTxn('2026-02-01', -499, 'Grimbyte Storage'),
    ]);
    const result = detectDoppelgangers([c1, c2]);
    expect(result.find((c) => c.id === 'id1')?.doppelgangerIds).toContain('id2');
  });

  it('unrelated merchants → no Doppelganger', () => {
    const c1 = mkCharge('id1', 'Haunt & Stream', [
      mkTxn('2026-01-01', -999, 'Haunt & Stream'),
      mkTxn('2026-02-01', -999, 'Haunt & Stream'),
    ]);
    const c2 = mkCharge('id2', 'Wraith Reads', [
      mkTxn('2026-01-01', -1399, 'Wraith Reads'),
      mkTxn('2026-02-01', -1399, 'Wraith Reads'),
    ]);
    expect(detectDoppelgangers([c1, c2]).some((c) => isDoppel(c))).toBe(false);
  });

  it('same-day, same-amount rows inside one group → double-charge Doppelganger', () => {
    const c = mkCharge('id1', 'Vexa Play', [
      mkTxn('2026-01-15', -1299, 'Vexa Play'),
      mkTxn('2026-02-15', -1299, 'Vexa Play'),
      mkTxn('2026-02-15', -1299, 'Vexa Play'),
    ]);
    const [r] = detectDoppelgangers([c]);
    const monster = r?.monsters.find((m) => m.type === 'Doppelganger');
    expect(monster?.doubleChargeDates).toEqual(['2026-02-15']);
    expect(monster?.doppelgangerIds).toEqual([]);
    expect(r?.transactions).toHaveLength(3);
  });

  it('same day with different amounts is not a double charge', () => {
    const c = mkCharge('id1', 'Vexa Play', [
      mkTxn('2026-02-15', -1299, 'Vexa Play'),
      mkTxn('2026-02-15', -999, 'Vexa Play'),
    ]);
    expect(findDoubleChargeDates(c)).toEqual([]);
  });

  it('does not mutate its input and returns new objects for flagged groups', () => {
    const c1 = mkCharge('id1', 'Grimbyte Cloud', [
      mkTxn('2026-01-15', -1299, 'Grimbyte Cloud'),
      mkTxn('2026-02-15', -1299, 'Grimbyte Cloud'),
    ]);
    const c2 = mkCharge('id2', 'Grimbyte Cloud', [
      mkTxn('2026-01-28', -1299, 'Grimbyte Cloud'),
      mkTxn('2026-02-28', -1299, 'Grimbyte Cloud'),
    ]);
    const before = JSON.stringify([c1, c2]);
    const result = detectDoppelgangers([c1, c2]);
    expect(JSON.stringify([c1, c2])).toBe(before);
    expect(result[0]).not.toBe(c1);
    expect(c1.monsters).toHaveLength(0);
  });
});
