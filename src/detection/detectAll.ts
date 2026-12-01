/**
 * detectAll.ts
 * Main entry point for the monster detection pipeline.
 * Pure and deterministic: the input is never mutated, every stage returns new
 * objects, and the same rows in any order give the same groups in the same
 * order.
 */

import type { Transaction } from '../parser/types.js';
import type { Monster, RecurringCharge } from './types.js';
import { compareTransactions, dropReversals, mergePending, separateRefunds } from './preprocess.js';
import { compareCharges, groupRecurring } from './groupRecurring.js';
import { detectVampire, hasAmountChanged } from './detectVampire.js';
import { detectDoppelgangers } from './detectDoppelganger.js';
import { GHOST_NOTE, isGhostGroup } from './detectGhost.js';

const CONVERSION_NOTE = 'Amount changed — may be currency conversion';

/** Vampire monster, or a conversion note when only the card amount moved. */
function withVampire(charge: RecurringCharge, hasOriginalCurrency: boolean): RecurringCharge {
  const vampire = detectVampire(charge, hasOriginalCurrency);
  if (vampire) return { ...charge, monsters: [...charge.monsters, vampire] };

  if (!hasAmountChanged(charge)) return charge;

  if (hasOriginalCurrency) {
    // Card amount wobbles while the original amount is constant: FX, not a price rise.
    const first = charge.transactions[0];
    const originalConstant = charge.transactions.every(
      (t) => (t.originalAmount ?? t.amount) === (first?.originalAmount ?? first?.amount),
    );
    return originalConstant ? { ...charge, amountNote: CONVERSION_NOTE } : charge;
  }
  // No original-currency columns at all: a change may be conversion, never a Vampire.
  return { ...charge, amountNote: CONVERSION_NOTE };
}

/** Ghost monster when every raw descriptor of the group is unreadable. */
function withGhost(charge: RecurringCharge): RecurringCharge {
  const raws = charge.transactions.map((t) => t.rawDescriptor);
  if (!isGhostGroup(raws, charge.merchant)) return charge;
  const ghost: Monster = { type: 'Ghost', ghostNote: GHOST_NOTE };
  return { ...charge, monsters: [...charge.monsters, ghost] };
}

/**
 * Run the full detection pipeline on parsed transactions.
 *
 *  1. Sort rows into a total order (input order never matters)
 *  2. Merge pending rows with their posted twins
 *  3. Drop reversal pairs
 *  4. Separate refunds from spending
 *  5. Group into recurring charges
 *  6. Vampire (or conversion note), Doppelganger, Ghost
 *  7. Return groups by annual cost descending, then id
 *
 * Zombie and Trap are never detected from data.
 */
export function detectAll(transactions: readonly Transaction[]): RecurringCharge[] {
  if (transactions.length === 0) return [];

  const ordered = [...transactions].sort(compareTransactions);
  const hasOriginalCurrency = ordered.some((t) => !!t.originalCurrency);

  const { spending, refunds } = separateRefunds(dropReversals(mergePending(ordered)));
  const grouped = groupRecurring(spending, refunds);
  if (grouped.length === 0) return [];

  const withVampires = grouped.map((c) => withVampire(c, hasOriginalCurrency));
  const withDoppelgangers = detectDoppelgangers(withVampires);
  return withDoppelgangers.map(withGhost).sort(compareCharges);
}
