import { describe, it, expect } from 'vitest';
import {
  hasSteadyPrice,
  classifyGap,
  splitByCadence,
  dominantInterval,
  groupRecurring,
  gapMultiple,
  stripRefundWords,
} from './groupRecurring.js';
import { stableId } from './stableId.js';
import type { Transaction } from '../parser/types.js';

function mkTxn(date: string, amount = -1299, desc = 'Grimbyte Cloud', currency = 'USD'): Transaction {
  return {
    date,
    amount,
    currency,
    normalisedDescriptor: desc,
    rawDescriptor: desc.toUpperCase(),
    pending: false,
    refund: false,
    sourceLine: 1,
  };
}

describe('classifyGap', () => {
  it('5-9 → weekly', () => {
    for (const d of [5, 7, 9]) expect(classifyGap(d)).toBe('weekly');
  });
  it('28-33 → monthly', () => {
    for (const d of [28, 30, 33]) expect(classifyGap(d)).toBe('monthly');
  });
  it('355-375 → yearly', () => {
    for (const d of [355, 365, 375]) expect(classifyGap(d)).toBe('yearly');
  });
  it('91 (quarterly) → null', () => expect(classifyGap(91)).toBeNull());
  it('183 (semi-annual) → null', () => expect(classifyGap(183)).toBeNull());
  it('10 → null', () => expect(classifyGap(10)).toBeNull());
  it('27 → null', () => expect(classifyGap(27)).toBeNull());
  it('34 → null', () => expect(classifyGap(34)).toBeNull());
});

describe('splitByCadence', () => {
  it('monthly series → one sub-group', () => {
    const txns = ['2026-01-15','2026-02-15','2026-03-15'].map((d) => mkTxn(d));
    const groups = splitByCadence(txns);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveLength(3);
  });

  it('GRIMBYTE CLOUD 15th+28th → two sub-groups', () => {
    const txns = [
      '2026-01-15','2026-02-15','2026-03-15',
      '2026-01-28','2026-02-28','2026-03-28',
    ]
      .map((d) => mkTxn(d))
      .sort((a, b) => a.date.localeCompare(b.date));
    const groups = splitByCadence(txns);
    expect(groups.length).toBeGreaterThanOrEqual(2);
  });

  it('single charge → one sub-group of 1', () => {
    expect(splitByCadence([mkTxn('2026-01-15')])).toHaveLength(1);
  });

  it('quarterly charges → no recognisable cadence group', () => {
    const txns = ['2026-01-15','2026-04-15','2026-07-15'].map((d) => mkTxn(d));
    const groups = splitByCadence(txns);
    // Each quarterly gap starts a new sub-group of 1
    const valids = groups.filter((g) => {
      const iv = dominantInterval(g);
      return iv !== null && g.length >= 2;
    });
    expect(valids).toHaveLength(0);
  });
});

describe('gapMultiple (missed charges)', () => {
  it('1x, 2x and 3x of the monthly band', () => {
    expect(gapMultiple(31, 'monthly')).toBe(1);
    expect(gapMultiple(59, 'monthly')).toBe(2);
    expect(gapMultiple(92, 'monthly')).toBe(3);
  });
  it('outside the tolerance → 0', () => {
    expect(gapMultiple(45, 'monthly')).toBe(0);
    expect(gapMultiple(100, 'monthly')).toBe(0);
    expect(gapMultiple(0, 'monthly')).toBe(0);
  });
  it('weekly and yearly scale the same way', () => {
    expect(gapMultiple(14, 'weekly')).toBe(2);
    expect(gapMultiple(730, 'yearly')).toBe(2);
  });
});

describe('splitByCadence — missed charges', () => {
  it('a 2x gap continues a committed series', () => {
    const txns = ['2026-01-15', '2026-02-15', '2026-04-15', '2026-05-15'].map((d) => mkTxn(d));
    expect(splitByCadence(txns)).toHaveLength(1);
  });

  it('a 3x gap continues a committed series', () => {
    const txns = ['2026-01-15', '2026-02-15', '2026-05-15'].map((d) => mkTxn(d));
    expect(splitByCadence(txns)).toHaveLength(1);
  });

  it('an uncommitted series never accepts a multiple (quarterly stays unclassified)', () => {
    const txns = ['2026-01-15', '2026-04-15'].map((d) => mkTxn(d));
    expect(splitByCadence(txns)).toHaveLength(2);
  });

  it('keeps interleaved 15th/28th series apart even when one skips a month', () => {
    const txns = [
      '2026-01-15', '2026-01-28', '2026-02-15', '2026-02-28',
      '2026-04-15', '2026-04-28', '2026-05-15', '2026-05-28',
    ].map((d) => mkTxn(d));
    const parts = splitByCadence(txns);
    expect(parts).toHaveLength(2);
    expect(parts.map((p) => p.length)).toEqual([4, 4]);
  });
});

describe('groupRecurring — double charge, refunds, order', () => {
  it('keeps both rows of a same-day, same-amount double charge in the series', () => {
    const txns = [
      mkTxn('2026-01-15'), mkTxn('2026-02-15'), mkTxn('2026-02-15'), mkTxn('2026-03-15'),
    ];
    const [g] = groupRecurring(txns, []);
    expect(g?.transactions).toHaveLength(4);
    expect(g?.annualCost).toBe(1299 * 12);
  });

  it('a lone same-day pair does not make a recurring group', () => {
    expect(groupRecurring([mkTxn('2026-01-15'), mkTxn('2026-01-15')], [])).toHaveLength(0);
  });

  it('stripRefundWords removes refund words in several languages', () => {
    expect(stripRefundWords('Refund Crypt Fitness')).toBe('Crypt Fitness');
    expect(stripRefundWords('Crypt Fitness Reversal')).toBe('Crypt Fitness');
    expect(stripRefundWords('Return: Crypt Fitness')).toBe('Crypt Fitness');
    expect(stripRefundWords('Credit Crypt Fitness')).toBe('Crypt Fitness');
    expect(stripRefundWords('Возврат Crypt Fitness')).toBe('Crypt Fitness');
    expect(stripRefundWords('Crypt Fitness')).toBe('Crypt Fitness');
    expect(stripRefundWords('Refund')).toBe('');
  });

  it('attaches a refund whose descriptor carries a refund word', () => {
    const txns = ['2026-01-20', '2026-02-20'].map((d) => mkTxn(d, -4500, 'Crypt Fitness'));
    const refund: Transaction = { ...mkTxn('2026-03-01', 4500, 'Refund Crypt Fitness'), refund: true };
    const [g] = groupRecurring(txns, [refund]);
    expect(g?.relatedRefunds).toHaveLength(1);
  });

  it('returns groups sorted by annualCost descending, then id', () => {
    const cheap = ['2026-01-05', '2026-02-05'].map((d) => mkTxn(d, -500, 'Cheap Thing'));
    const dear = ['2026-01-06', '2026-02-06'].map((d) => mkTxn(d, -4500, 'Dear Thing'));
    expect(groupRecurring([...cheap, ...dear], []).map((g) => g.merchant)).toEqual([
      'Dear Thing',
      'Cheap Thing',
    ]);
  });

  it('does not mutate its inputs', () => {
    const txns = ['2026-01-15', '2026-02-15', '2026-03-15'].map((d) => mkTxn(d));
    const refunds: Transaction[] = [{ ...mkTxn('2026-03-20', 1299), refund: true }];
    const before = JSON.stringify([txns, refunds]);
    for (const t of txns) Object.freeze(t);
    Object.freeze(txns);
    Object.freeze(refunds);
    expect(() => groupRecurring(txns, refunds)).not.toThrow();
    expect(JSON.stringify([txns, refunds])).toBe(before);
  });
});

describe('stableId', () => {
  it('same input → same id', () => {
    expect(stableId('Grimbyte Cloud', 'USD', 'monthly', 0)).toBe(
      stableId('Grimbyte Cloud', 'USD', 'monthly', 0),
    );
  });
  it('different seriesIndex → different id', () => {
    expect(stableId('Grimbyte Cloud', 'USD', 'monthly', 0)).not.toBe(
      stableId('Grimbyte Cloud', 'USD', 'monthly', 1),
    );
  });
  it('different merchant → different id', () => {
    expect(stableId('Grimbyte Cloud', 'USD', 'monthly', 0)).not.toBe(
      stableId('Haunt & Stream', 'USD', 'monthly', 0),
    );
  });
});

describe('groupRecurring', () => {
  it('monthly charges → monthly group with correct annualCost', () => {
    const txns = ['2026-01-15','2026-02-15','2026-03-15'].map((d) => mkTxn(d, -1299));
    const [group] = groupRecurring(txns, []);
    expect(group.interval).toBe('monthly');
    expect(group.annualCost).toBe(1299 * 12);
  });

  it('weekly charges → weekly group', () => {
    const txns = ['2026-01-01','2026-01-08','2026-01-15'].map((d) => mkTxn(d, -499, 'Specter News'));
    const [g] = groupRecurring(txns, []);
    expect(g.interval).toBe('weekly');
    expect(g.annualCost).toBe(499 * 52);
  });

  it('yearly charges → yearly group', () => {
    const txns = ['2024-01-01','2025-01-01','2026-01-01'].map((d) => mkTxn(d, -4999, 'Dungeon Pro'));
    const [g] = groupRecurring(txns, []);
    expect(g.interval).toBe('yearly');
    expect(g.annualCost).toBe(4999 * 1);
  });

  it('single charge → no group', () => {
    expect(groupRecurring([mkTxn('2026-01-15')], [])).toHaveLength(0);
  });

  it('attaches refunds to matching group', () => {
    const txns = ['2026-01-15','2026-02-15'].map((d) => mkTxn(d, -1299));
    const refund: Transaction = { ...mkTxn('2026-03-01', 1299), refund: true };
    const [g] = groupRecurring(txns, [refund]);
    expect(g.relatedRefunds).toHaveLength(1);
  });

  it('shuffled input → same id', () => {
    const ordered = ['2026-01-15','2026-02-15','2026-03-15'].map((d) => mkTxn(d));
    const shuffled = ['2026-03-15','2026-01-15','2026-02-15'].map((d) => mkTxn(d));
    const [a] = groupRecurring(ordered, []);
    const [b] = groupRecurring(shuffled, []);
    expect(a.id).toBe(b.id);
  });

  it('GRIMBYTE CLOUD 15th+28th → two monthly groups', () => {
    const fifteenth = ['2026-01-15','2026-02-15','2026-03-15'].map((d) => mkTxn(d, -1299));
    const twentyeighth = ['2026-01-28','2026-02-28','2026-03-28'].map((d) => mkTxn(d, -1299));
    const groups = groupRecurring([...fifteenth, ...twentyeighth], []);
    expect(groups.filter((g) => g.merchant === 'Grimbyte Cloud')).toHaveLength(2);
  });
});

describe('hasSteadyPrice (irregular purchases are not subscriptions)', () => {
  const at = (amounts: number[]): Transaction[] => amounts.map((a, i) => mkTxn(`2026-0${i + 1}-05`, -a));

  it('a constant price, a price that creeps up and then repeats, and small conversion drift are steady', () => {
    expect(hasSteadyPrice(at([1299, 1299]))).toBe(true);
    expect(hasSteadyPrice(at([799, 799, 899, 899, 999, 999, 999, 999]))).toBe(true);
    expect(hasSteadyPrice(at([942, 938, 945, 941]))).toBe(true);
  });

  it('prices that never repeat are not steady', () => {
    expect(hasSteadyPrice(at([1299, 4500]))).toBe(false);
    expect(hasSteadyPrice(at([12_000, 87_000, 33_000, 150_000, 9_000]))).toBe(false);
    expect(hasSteadyPrice(at([1000, 1000, 5000, 7000, 9000]))).toBe(false); // the repeated price is under half
  });

  it('uses the original amount when the statement has one', () => {
    const fx = [940, 980, 1010].map((card, i) => ({ ...mkTxn(`2026-0${i + 1}-15`, -card), originalAmount: -849, originalCurrency: 'EUR' }));
    expect(hasSteadyPrice(fx)).toBe(true);
  });

  it('groupRecurring drops a weekly run of irregular purchases', () => {
    const shop = ['2026-01-02', '2026-01-09', '2026-01-16', '2026-01-23'].map((d, i) => mkTxn(d, -[4500, 12900, 870, 23000][i], 'Corner Crypt Shop'));
    expect(groupRecurring(shop, [])).toEqual([]);
  });
});