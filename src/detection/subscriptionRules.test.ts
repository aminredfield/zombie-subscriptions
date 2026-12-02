/**
 * The rules that tell a subscription from a shop: steady series, the 2-charge
 * exception, the shop share, memberships, and Doppelgangers only on real
 * subscriptions. Plus the demo statement pinned: same graves, same monster types.
 */
import { describe, it, expect } from 'vitest';
import { isSteadySeries, samePriceCount, subscriptionSeries } from './groupRecurring.js';
import { detectAll } from './detectAll.js';
import { parseCsv } from '../parser/parseCsv.js';
import type { Transaction } from '../parser/types.js';
import demoRaw from '../fixtures/demo-statement.SYNTHETIC.csv?raw';

function txn(date: string, minor: number, merchant = 'Corner Crypt Shop'): Transaction {
  return {
    date,
    amount: -minor,
    currency: 'USD',
    normalisedDescriptor: merchant,
    rawDescriptor: merchant.toUpperCase(),
    pending: false,
    refund: false,
    sourceLine: 1,
  };
}

const monthly = (minor: number, months: number, day = '03', merchant?: string): Transaction[] =>
  Array.from({ length: months }, (_, i) => txn(`2025-${String(i + 1).padStart(2, '0')}-${day}`, minor, merchant));

describe('steady series', () => {
  it('needs at least 3 charges at one price', () => {
    expect(isSteadySeries(monthly(1299, 3), monthly(1299, 3))).toBe(true);
    expect(isSteadySeries([...monthly(799, 2), ...monthly(999, 2, '04')], monthly(799, 4))).toBe(false);
    expect(samePriceCount([txn('2025-01-01', 1000), txn('2025-02-01', 1020), txn('2025-03-01', 5000)])).toBe(2);
  });

  it('a 2-charge series counts only when the merchant has nothing else at another price', () => {
    const two = monthly(1299, 2);
    expect(isSteadySeries(two, two)).toBe(true);
    expect(isSteadySeries(two, [...two, txn('2025-06-03', 1299)])).toBe(true); // the same price resumed
    expect(isSteadySeries(two, [...two, txn('2025-01-20', 4570)])).toBe(false); // a shop's other purchase
  });
});

describe('a shop is not a subscription', () => {
  /** A shop: 40 purchases of different amounts every few days. */
  const purchases = Array.from({ length: 40 }, (_, i) => txn(`2025-${String(1 + Math.floor(i / 4)).padStart(2, '0')}-${String(2 + (i % 4) * 7).padStart(2, '0')}`, 1000 + i * 337));

  it('two chance repeats a week apart inside a shop are no series', () => {
    const chance = [txn('2025-03-04', 18_700), txn('2025-03-11', 18_700)];
    const all = [...purchases, ...chance].sort((a, b) => (a.date < b.date ? -1 : 1));
    expect(subscriptionSeries(all, all)).toEqual([]);
    expect(detectAll(all)).toEqual([]);
  });

  it('same-day equal pairs inside a shop make no Doppelganger', () => {
    const pairs = [txn('2025-04-10', 5555), txn('2025-04-10', 5555), txn('2025-07-21', 777), txn('2025-07-21', 777)];
    const all = [...purchases, ...pairs].sort((a, b) => (a.date < b.date ? -1 : 1));
    expect(detectAll(all)).toEqual([]);
  });

  it('a store with random purchases and a 3+ month membership gives exactly the membership', () => {
    const membership = monthly(4990, 4, '01');
    const all = [...purchases, ...membership].sort((a, b) => (a.date < b.date ? -1 : 1));
    const found = detectAll(all);
    expect(found).toHaveLength(1);
    expect(found[0]?.interval).toBe('monthly');
    expect(found[0]?.transactions.map((t) => t.date)).toEqual(membership.map((t) => t.date));
    expect(found[0]?.monsters).toEqual([]);
  });

  it('a membership with a missed month in a shop is not trusted (only unbroken monthly runs)', () => {
    const broken = [txn('2025-01-01', 4990), txn('2025-02-01', 4990), txn('2025-04-01', 4990)];
    const all = [...purchases, ...broken].sort((a, b) => (a.date < b.date ? -1 : 1));
    expect(detectAll(all)).toEqual([]);
  });

  it('a merchant that is mostly a subscription keeps its series (no shop rule)', () => {
    const sub = monthly(1299, 10);
    const oneOff = txn('2025-05-20', 4500);
    const found = detectAll([...sub, oneOff].sort((a, b) => (a.date < b.date ? -1 : 1)));
    expect(found).toHaveLength(1);
    expect(found[0]?.transactions).toHaveLength(10);
  });
});

describe('the demo statement', () => {
  it('still gives the same graves and monster types', () => {
    const parsed = parseCsv(demoRaw);
    if (parsed.kind !== 'ParseSuccess') throw new Error(parsed.kind);
    const graves = detectAll(parsed.transactions).map((c) => [
      c.merchant,
      c.interval,
      c.transactions.length,
      c.monsters.map((m) => m.type).sort(),
    ]);
    // Every demo row is in its grave (checked against the CSV: 10, 8, 10 + 3, 10, 8, 9 charges).
    expect(graves).toEqual([
      ['Crypt Fitness', 'monthly', 10, []],
      ['Wraith Reads', 'monthly', 8, []],
      ['Grimbyte Cloud', 'monthly', 10, ['Doppelganger']],
      ['Grimbyte Cloud', 'monthly', 3, ['Doppelganger']],
      ['Haunt & Stream', 'monthly', 10, ['Vampire']],
      ['Specter Abroad', 'monthly', 8, []],
      ['Pmt', 'monthly', 9, ['Ghost']],
    ]);
  });
});
