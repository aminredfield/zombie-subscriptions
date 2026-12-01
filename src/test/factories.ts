/**
 * Builders for tests. Fictional merchants only.
 */

import type { Transaction } from '../parser/types.js';
import type { Monster, RecurringCharge, VampireInfo } from '../detection/types.js';

export function mkTxn(
  date: string,
  amount: number,
  merchant: string,
  extra: Partial<Transaction> = {},
): Transaction {
  return {
    date,
    amount,
    currency: 'USD',
    normalisedDescriptor: merchant,
    rawDescriptor: merchant.toUpperCase(),
    pending: false,
    refund: false,
    sourceLine: 1,
    ...extra,
  };
}

export interface ChargeSpec {
  id: string;
  merchant?: string;
  /** Positive minor units charged each period. */
  amount?: number;
  currency?: string;
  interval?: RecurringCharge['interval'];
  dates?: string[];
  monsters?: Monster[];
  amountNote?: string;
  relatedRefunds?: Transaction[];
  doppelgangerIds?: string[];
  rawDescriptor?: string;
}

const FACTOR = { weekly: 52, monthly: 12, yearly: 1 } as const;

export function mkCharge(spec: ChargeSpec): RecurringCharge {
  const merchant = spec.merchant ?? 'Grimbyte Cloud';
  const amount = spec.amount ?? 1299;
  const currency = spec.currency ?? 'USD';
  const interval = spec.interval ?? 'monthly';
  const dates = spec.dates ?? ['2026-01-15', '2026-02-15', '2026-03-15'];
  const transactions = dates.map((d, i) =>
    mkTxn(d, -amount, merchant, {
      currency,
      sourceLine: i + 1,
      ...(spec.rawDescriptor ? { rawDescriptor: spec.rawDescriptor } : {}),
    }),
  );
  return {
    id: spec.id,
    merchant,
    interval,
    transactions,
    latestAmount: -amount,
    currency,
    annualCost: amount * FACTOR[interval],
    monsters: spec.monsters ?? [],
    relatedRefunds: spec.relatedRefunds ?? [],
    ...(spec.amountNote ? { amountNote: spec.amountNote } : {}),
    ...(spec.doppelgangerIds ? { doppelgangerIds: spec.doppelgangerIds } : {}),
  };
}

export function vampire(info: Partial<VampireInfo> = {}): Monster {
  return {
    type: 'Vampire',
    vampire: {
      from: 799,
      to: 999,
      currency: 'USD',
      percent: 25.0,
      startDate: '2026-01-03',
      endDate: '2026-10-03',
      ...info,
    },
  };
}

export const ghost = (): Monster => ({ type: 'Ghost', ghostNote: 'Unknown recurring charge — check it.' });

export const doppelganger = (ids: string[] = [], doubleChargeDates?: string[]): Monster => ({
  type: 'Doppelganger',
  doppelgangerIds: ids,
  ...(doubleChargeDates ? { doubleChargeDates } : {}),
});
