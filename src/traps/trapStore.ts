/**
 * trapStore.ts
 * Traps the user entered (by hand or from a pasted signup email). In memory
 * only. A trap is never inferred from the statement.
 */

import { signal } from '@preact/signals';
import type { RecurringCharge, Trap } from '../detection/types.js';

export const traps = signal<readonly Trap[]>([]);

/** Add a confirmed trap. A trap with the same id replaces the old one. */
export function addTrap(trap: Trap): void {
  traps.value = [...traps.value.filter((t) => t.id !== trap.id), trap];
}

export function clearTraps(): void {
  traps.value = [];
}

const ANNUAL_FACTOR = { monthly: 12, yearly: 1 } as const;

/** What the trap costs per year once the trial converts. */
export function trapAnnualCost(trap: Trap): number {
  return trap.price * ANNUAL_FACTOR[trap.interval];
}

/**
 * A charge-shaped view of a trap so the hunt can treat it like any monster:
 * no transactions, no data-derived monsters, annual cost = price × 12 or × 1.
 */
export function trapToCharge(trap: Trap): RecurringCharge {
  return {
    id: trap.id,
    merchant: trap.service,
    interval: trap.interval,
    transactions: [],
    latestAmount: -trap.price,
    currency: trap.currency,
    annualCost: trapAnnualCost(trap),
    monsters: [],
    relatedRefunds: [],
  };
}
