import { describe, it, expect } from 'vitest';
import { detectVampire, hasAmountChanged } from './detectVampire.js';
import type { RecurringCharge } from './types.js';
import type { Transaction } from '../parser/types.js';

function mkTxn(date: string, amount: number, origAmount?: number, origCurrency?: string): Transaction {
  return {
    date,
    amount,
    currency: 'USD',
    originalAmount: origAmount,
    originalCurrency: origCurrency,
    normalisedDescriptor: 'Haunt & Stream',
    rawDescriptor: 'HAUNT & STREAM',
    pending: false,
    refund: false,
    sourceLine: 1,
  };
}

function mkCharge(txns: Transaction[]): RecurringCharge {
  const sorted = [...txns].sort((a, b) => a.date.localeCompare(b.date));
  return {
    id: 'test',
    merchant: 'Haunt & Stream',
    interval: 'monthly',
    transactions: sorted,
    latestAmount: sorted[sorted.length - 1].amount,
    currency: 'USD',
    annualCost: Math.abs(sorted[sorted.length - 1].amount) * 12,
    monsters: [],
    relatedRefunds: [],
  };
}

describe('detectVampire', () => {
  it('3+ charges, originalAmount rose and never went below first → Vampire', () => {
    const txns = [
      mkTxn('2026-01-03', -799, 799, 'USD'),
      mkTxn('2026-02-03', -799, 799, 'USD'),
      mkTxn('2026-03-03', -899, 899, 'USD'),
      mkTxn('2026-04-03', -899, 899, 'USD'),
      mkTxn('2026-05-03', -999, 999, 'USD'),
    ];
    const charge = mkCharge(txns);
    const monster = detectVampire(charge, true);
    expect(monster).not.toBeNull();
    expect(monster!.type).toBe('Vampire');
    expect(monster!.vampire!.from).toBe(799);
    expect(monster!.vampire!.to).toBe(999);
    expect(monster!.vampire!.percent).toBeCloseTo(25.2, 0);
  });

  it('amount rose then fell back below first → no Vampire', () => {
    const txns = [
      mkTxn('2026-01-03', -999, 999, 'USD'),
      mkTxn('2026-02-03', -1299, 1299, 'USD'),
      mkTxn('2026-03-03', -799, 799, 'USD'),
    ];
    expect(detectVampire(mkCharge(txns), true)).toBeNull();
  });

  it('< 3 charges → no Vampire', () => {
    const txns = [
      mkTxn('2026-01-03', -799, 799, 'USD'),
      mkTxn('2026-02-03', -999, 999, 'USD'),
    ];
    expect(detectVampire(mkCharge(txns), true)).toBeNull();
  });

  it('hasOriginalCurrency false → no Vampire even if card amounts vary', () => {
    const txns = [
      mkTxn('2026-01-03', -799),
      mkTxn('2026-02-03', -899),
      mkTxn('2026-03-03', -999),
    ];
    expect(detectVampire(mkCharge(txns), false)).toBeNull();
  });

  it('card-currency wobbles but originalAmount constant → no Vampire', () => {
    const txns = [
      mkTxn('2026-01-03', -942, 849, 'EUR'),
      mkTxn('2026-02-03', -938, 849, 'EUR'),
      mkTxn('2026-03-03', -945, 849, 'EUR'),
      mkTxn('2026-04-03', -941, 849, 'EUR'),
    ];
    expect(detectVampire(mkCharge(txns), true)).toBeNull();
  });

  // Review item 2: after the first rise, no later charge may be at or below the first price.
  it('7.99, 9.99, 7.99, 9.99 (flip-flop) → no Vampire', () => {
    const txns = [
      mkTxn('2026-01-03', -799, 799, 'USD'),
      mkTxn('2026-02-03', -999, 999, 'USD'),
      mkTxn('2026-03-03', -799, 799, 'USD'),
      mkTxn('2026-04-03', -999, 999, 'USD'),
    ];
    expect(detectVampire(mkCharge(txns), true)).toBeNull();
  });

  it('a later charge equal to the first price after the rise → no Vampire', () => {
    const txns = [
      mkTxn('2026-01-03', -799, 799, 'USD'),
      mkTxn('2026-02-03', -899, 899, 'USD'),
      mkTxn('2026-03-03', -799, 799, 'USD'),
      mkTxn('2026-04-03', -999, 999, 'USD'),
    ];
    expect(detectVampire(mkCharge(txns), true)).toBeNull();
  });

  it('"to" is the latest price, not the highest', () => {
    const txns = [
      mkTxn('2026-01-03', -799, 799, 'USD'),
      mkTxn('2026-02-03', -1299, 1299, 'USD'),
      mkTxn('2026-03-03', -999, 999, 'USD'),
      mkTxn('2026-04-03', -999, 999, 'USD'),
    ];
    const info = detectVampire(mkCharge(txns), true)?.vampire;
    expect(info?.from).toBe(799);
    expect(info?.to).toBe(999);
    expect(info?.percent).toBe(25.0);
    expect(info?.startDate).toBe('2026-01-03');
    expect(info?.endDate).toBe('2026-04-03');
  });

  it('a stepped rise that never returns to the first price → Vampire', () => {
    const txns = [
      mkTxn('2026-01-03', -799, 799, 'USD'),
      mkTxn('2026-02-03', -899, 899, 'USD'),
      mkTxn('2026-03-03', -999, 999, 'USD'),
    ];
    expect(detectVampire(mkCharge(txns), true)?.vampire?.to).toBe(999);
  });

  it('uniform amounts → no Vampire', () => {
    const txns = [
      mkTxn('2026-01-03', -999, 999, 'USD'),
      mkTxn('2026-02-03', -999, 999, 'USD'),
      mkTxn('2026-03-03', -999, 999, 'USD'),
    ];
    expect(detectVampire(mkCharge(txns), true)).toBeNull();
  });
});

describe('hasAmountChanged', () => {
  it('uniform → false', () => {
    const c = mkCharge([mkTxn('2026-01-01', -999), mkTxn('2026-02-01', -999)]);
    expect(hasAmountChanged(c)).toBe(false);
  });
  it('varied → true', () => {
    const c = mkCharge([mkTxn('2026-01-01', -799), mkTxn('2026-02-01', -999)]);
    expect(hasAmountChanged(c)).toBe(true);
  });
});
