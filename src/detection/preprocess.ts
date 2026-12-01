/**
 * preprocess.ts
 * Clean the transaction list before grouping:
 *  1. Merge pending rows with their posted twins.
 *  2. Drop reversal pairs.
 *  3. Separate refunds from spending.
 */

import type { Transaction } from '../parser/types.js';

/** Absolute difference in calendar days between two ISO date strings. */
export function dateDiffDays(a: string, b: string): number {
  const msPerDay = 86_400_000;
  return Math.abs(Date.parse(a) - Date.parse(b)) / msPerDay;
}

function cmp<T extends string | number | boolean>(a: T, b: T): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Total order over transactions, independent of input row order.
 * Every field that can differ between two rows takes part, so sorting a
 * shuffled list always yields the same sequence.
 */
export function compareTransactions(a: Transaction, b: Transaction): number {
  return (
    cmp(a.date, b.date) ||
    cmp(a.amount, b.amount) ||
    cmp(a.normalisedDescriptor, b.normalisedDescriptor) ||
    cmp(a.currency, b.currency) ||
    cmp(a.rawDescriptor, b.rawDescriptor) ||
    cmp(a.sourceLine, b.sourceLine) ||
    cmp(a.originalAmount ?? 0, b.originalAmount ?? 0) ||
    cmp(a.originalCurrency ?? '', b.originalCurrency ?? '') ||
    cmp(a.pending, b.pending) ||
    cmp(a.refund, b.refund)
  );
}

/**
 * Merge pending transactions with their posted twins.
 * - Posted twin: not pending, same absolute amount, within 5 days, normalised
 *   descriptor starts with the same 8 characters.
 * - If a match is found: keep the posted row, discard the pending row.
 * - If no match: keep the pending row unchanged.
 */
export function mergePending(txns: Transaction[]): Transaction[] {
  const pending = txns.filter((t) => t.pending);
  const nonPending = txns.filter((t) => !t.pending);

  const consumed = new Set<number>(); // indices in nonPending that matched

  for (const p of pending) {
    const pDesc = p.normalisedDescriptor.slice(0, 8).toLowerCase();
    let matchIdx = -1;
    for (let i = 0; i < nonPending.length; i++) {
      if (consumed.has(i)) continue;
      const c = nonPending[i];
      if (
        Math.abs(c.amount) === Math.abs(p.amount) &&
        dateDiffDays(c.date, p.date) <= 5 &&
        c.normalisedDescriptor.slice(0, 8).toLowerCase() === pDesc
      ) {
        matchIdx = i;
        break;
      }
    }
    if (matchIdx !== -1) {
      consumed.add(matchIdx); // keep posted; discard pending
    } else {
      nonPending.push(p); // no match → keep pending
    }
  }

  return nonPending;
}

/**
 * Drop reversal pairs: two transactions that share the same normalisedDescriptor,
 * have equal absolute amounts, opposite signs, and fall within 2 calendar days.
 * Both are discarded.
 */
export function dropReversals(txns: Transaction[]): Transaction[] {
  const dropped = new Set<number>();

  for (let i = 0; i < txns.length; i++) {
    if (dropped.has(i)) continue;
    const a = txns[i];
    for (let j = i + 1; j < txns.length; j++) {
      if (dropped.has(j)) continue;
      const b = txns[j];
      if (
        a.normalisedDescriptor === b.normalisedDescriptor &&
        a.amount === -b.amount &&
        dateDiffDays(a.date, b.date) <= 2
      ) {
        dropped.add(i);
        dropped.add(j);
        break;
      }
    }
  }

  return txns.filter((_, i) => !dropped.has(i));
}

/**
 * Separate refunds from spending.
 * Spending: negative amount, not a refund.
 * Refunds: refund === true.
 * Other positive amounts (not refunds) are ignored for recurring detection.
 */
export function separateRefunds(txns: Transaction[]): {
  spending: Transaction[];
  refunds: Transaction[];
} {
  const spending: Transaction[] = [];
  const refunds: Transaction[] = [];

  for (const t of txns) {
    if (t.refund) {
      refunds.push(t);
    } else if (t.amount < 0) {
      spending.push(t);
    }
    // positive non-refund rows are silently ignored
  }

  return { spending, refunds };
}
