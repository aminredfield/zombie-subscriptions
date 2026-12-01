import { describe, it, expect } from 'vitest';
import { mergePending, dropReversals, separateRefunds, dateDiffDays } from './preprocess.js';
import type { Transaction } from '../parser/types.js';

function mkTxn(overrides: Partial<Transaction> & { amount: number; date: string }): Transaction {
  return {
    normalisedDescriptor: 'Grimbyte Cloud',
    rawDescriptor: 'GRIMBYTE CLOUD',
    currency: 'USD',
    pending: false,
    refund: false,
    sourceLine: 1,
    ...overrides,
  };
}

describe('dateDiffDays', () => {
  it('same day → 0', () => expect(dateDiffDays('2026-01-15', '2026-01-15')).toBe(0));
  it('3 days apart', () => expect(dateDiffDays('2026-01-10', '2026-01-13')).toBe(3));
  it('order does not matter', () => expect(dateDiffDays('2026-01-13', '2026-01-10')).toBe(3));
});

describe('mergePending', () => {
  it('merges pending with posted twin within 5 days', () => {
    const pending = mkTxn({ amount: -999, date: '2026-01-10', pending: true, normalisedDescriptor: 'Haunt & Stream' });
    const posted  = mkTxn({ amount: -999, date: '2026-01-13', pending: false, normalisedDescriptor: 'Haunt & Stream' });
    const result = mergePending([pending, posted]);
    expect(result).toHaveLength(1);
    expect(result[0].pending).toBe(false);
  });

  it('keeps pending when no match found', () => {
    const pending = mkTxn({ amount: -999, date: '2026-01-10', pending: true });
    const result = mergePending([pending]);
    expect(result).toHaveLength(1);
    expect(result[0].pending).toBe(true);
  });

  it('does not merge when gap > 5 days', () => {
    const pending = mkTxn({ amount: -999, date: '2026-01-01', pending: true });
    const posted  = mkTxn({ amount: -999, date: '2026-01-08', pending: false });
    const result = mergePending([pending, posted]);
    expect(result).toHaveLength(2);
  });

  it('does not merge different amounts', () => {
    const pending = mkTxn({ amount: -999, date: '2026-01-10', pending: true });
    const posted  = mkTxn({ amount: -1299, date: '2026-01-11', pending: false });
    const result = mergePending([pending, posted]);
    expect(result).toHaveLength(2);
  });
});

describe('dropReversals', () => {
  it('drops a reversal pair within 2 days', () => {
    const a = mkTxn({ amount: -999, date: '2026-07-05' });
    const b = mkTxn({ amount:  999, date: '2026-07-07' });
    const other = mkTxn({ amount: -1299, date: '2026-01-15' });
    const result = dropReversals([a, b, other]);
    expect(result).toHaveLength(1);
    expect(result[0].amount).toBe(-1299);
  });

  it('keeps both when gap > 2 days', () => {
    const a = mkTxn({ amount: -999, date: '2026-07-05' });
    const b = mkTxn({ amount:  999, date: '2026-07-09' });
    expect(dropReversals([a, b])).toHaveLength(2);
  });

  it('keeps both when descriptors differ', () => {
    const a = mkTxn({ amount: -999, date: '2026-07-05', normalisedDescriptor: 'Grimbyte Cloud' });
    const b = mkTxn({ amount:  999, date: '2026-07-06', normalisedDescriptor: 'Haunt & Stream' });
    expect(dropReversals([a, b])).toHaveLength(2);
  });
});

describe('separateRefunds', () => {
  it('routes refund to refunds bucket', () => {
    const r = mkTxn({ amount: 999, refund: true, date: '2026-05-01' });
    const { spending, refunds } = separateRefunds([r]);
    expect(spending).toHaveLength(0);
    expect(refunds).toHaveLength(1);
  });

  it('routes negative non-refund to spending', () => {
    const s = mkTxn({ amount: -999, date: '2026-01-15' });
    const { spending, refunds } = separateRefunds([s]);
    expect(spending).toHaveLength(1);
    expect(refunds).toHaveLength(0);
  });

  it('ignores positive non-refund', () => {
    const p = mkTxn({ amount: 100, date: '2026-01-15' });
    const { spending, refunds } = separateRefunds([p]);
    expect(spending).toHaveLength(0);
    expect(refunds).toHaveLength(0);
  });
});
