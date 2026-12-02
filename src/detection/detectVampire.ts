/**
 * detectVampire.ts
 * Detect price creep on a recurring charge in the original currency.
 *
 * Rules:
 *  - If the file has no originalCurrency data at all: never mark Vampire;
 *    if card amounts vary, set amountNote on the caller side.
 *  - If the file has originalCurrency data: use originalAmount/originalCurrency
 *    per transaction. A row with empty originalCurrency in such a file was
 *    not converted; treat its amount as the original.
 *  - Vampire requires ≥ 3 charges, the amount rose at least once compared to
 *    the first charge, AND after the first rise no later charge is at or below
 *    the first price. The 'to' value is the LATEST price, not the highest.
 *
 * Example that is NOT a Vampire: 7.99 → 9.99 → 7.99 → 9.99
 *   (falls back to 7.99 after the first rise → NOT a Vampire).
 */

import type { Transaction } from '../parser/types.js';
import type { Monster, RecurringCharge, VampireInfo } from './types.js';

/** Check whether the card-currency amount changed across any two charges. */
export function hasAmountChanged(charge: RecurringCharge): boolean {
  const amounts = charge.transactions.map((t) => t.amount);
  return amounts.some((a) => a !== amounts[0]);
}

/**
 * Determine the effective original amount for a transaction.
 * If the file has originalCurrency data and this row has originalAmount,
 * use it. Otherwise fall back to the card amount.
 */
function effectiveAmount(t: Transaction): number {
  if (t.originalAmount !== undefined && t.originalAmount !== 0) {
    return Math.abs(t.originalAmount);
  }
  return Math.abs(t.amount);
}

/**
 * Detect Vampire on a RecurringCharge.
 * Returns a Monster of type 'Vampire', or null.
 *
 * @param charge - The recurring charge to analyse.
 * @param hasOriginalCurrency - True if any transaction in the whole batch
 *   has a non-empty originalCurrency field.
 */
export function detectVampire(
  charge: RecurringCharge,
  hasOriginalCurrency: boolean,
): Monster | null {
  const txns = charge.transactions; // already sorted by date

  if (!hasOriginalCurrency) {
    return null;
  }

  if (txns.length < 3) return null;

  // Find most common originalCurrency in the group
  const currencyFreq = new Map<string, number>();
  for (const t of txns) {
    if (t.originalCurrency) {
      currencyFreq.set(t.originalCurrency, (currencyFreq.get(t.originalCurrency) ?? 0) + 1);
    }
  }
  let origCurrency = charge.currency;
  let maxFreq = 0;
  for (const [c, freq] of currencyFreq) {
    if (freq > maxFreq) { maxFreq = freq; origCurrency = c; }
  }

  const amounts = txns.map(effectiveAmount);
  const first = amounts[0];
  const latest = amounts[amounts.length - 1];

  // Latest price must be strictly above first
  if (latest <= first) return null;

  // After the first rise, no charge may be at or below the first price.
  // Find the index of the first rise.
  let firstRiseIdx = -1;
  for (let i = 1; i < amounts.length; i++) {
    if (amounts[i] > first) { firstRiseIdx = i; break; }
  }
  if (firstRiseIdx === -1) return null;

  // Every amount from firstRiseIdx onward must be > first
  for (let i = firstRiseIdx; i < amounts.length; i++) {
    if (amounts[i] <= first) return null;
  }

  const percent = Math.round(((latest - first) / first) * 1000) / 10;

  const startDate = txns[0].date;
  const endDate = txns[txns.length - 1].date;

  const info: VampireInfo = {
    from: first,
    to: latest,
    currency: origCurrency,
    percent,
    startDate,
    endDate,
  };

  return { type: 'Vampire', vampire: info };
}
