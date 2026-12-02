/**
 * monsterStore.ts
 * Preact-signals store for the hunt. In memory only; nothing is persisted.
 */

import { computed, signal } from '@preact/signals';
import type { RecurringCharge } from '../detection/types.js';
import { clearTraps, trapToCharge, traps } from '../traps/trapStore.js';
import { toMonster, type Monster } from './Monster.js';
import {
  EMPTY_HUNT,
  huntReducer,
  pendingUndo,
  stateOf,
  type HuntAction,
  type HuntSnapshot,
  type UndoRecord,
} from './huntMachine.js';
import { savedPerYear, type SavedEntry } from './savedCounter.js';

const snapshot = signal<HuntSnapshot>(EMPTY_HUNT);

/** Charges found by detectAll, in detectAll's order (annual cost, then id). */
export const charges = signal<readonly RecurringCharge[]>([]);

/** Detected charges first, then the traps the user added. */
export const monsters = computed<Monster[]>(() => [
  ...charges.value.map((c) => toMonster(c, stateOf(snapshot.value, c.id))),
  ...traps.value.map((t) => toMonster(trapToCharge(t), stateOf(snapshot.value, t.id), t)),
]);

export const saved = computed<SavedEntry[]>(() => savedPerYear(monsters.value));

export const undoRecord = computed<UndoRecord | undefined>(() => pendingUndo(snapshot.value));

function dispatch(action: HuntAction): void {
  snapshot.value = huntReducer(snapshot.value, action);
}

export function startHunt(found: readonly RecurringCharge[]): void {
  charges.value = found;
  clearTraps();
  dispatch({ type: 'reset' });
}

export function resetHunt(): void {
  charges.value = [];
  clearTraps();
  dispatch({ type: 'reset' });
}

export const tame = (id: string): void => dispatch({ type: 'tame', id });
export const zombify = (id: string): void => dispatch({ type: 'zombify', id });
export const kill = (id: string): void => dispatch({ type: 'kill', id });
export const undo = (): void => dispatch({ type: 'undo' });

export function getMonster(id: string): Monster | undefined {
  return monsters.value.find((m) => m.id === id);
}
