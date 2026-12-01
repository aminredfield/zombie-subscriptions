import type { RecurringCharge } from '../../detection/types.js';

export interface PricePoint {
  date: string;
  /** Absolute minor units in `currency`. */
  minor: number;
}

export interface PriceSeries {
  points: PricePoint[];
  /** The original currency when the statement has one, else the card currency. */
  currency: string;
}

/**
 * The price of each charge in the original currency, the same view the Vampire
 * detector uses: a row without an original amount was not converted, so its
 * own amount is the original.
 */
export function priceSeries(charge: RecurringCharge): PriceSeries {
  const counts = new Map<string, number>();
  for (const t of charge.transactions) {
    if (t.originalCurrency) counts.set(t.originalCurrency, (counts.get(t.originalCurrency) ?? 0) + 1);
  }
  let currency = charge.currency;
  let best = 0;
  for (const [code, n] of counts) {
    if (n > best) {
      best = n;
      currency = code;
    }
  }

  const points = charge.transactions.map((t) => ({
    date: t.date,
    minor: Math.abs(t.originalAmount !== undefined && t.originalAmount !== 0 ? t.originalAmount : t.amount),
  }));
  return { points, currency };
}
