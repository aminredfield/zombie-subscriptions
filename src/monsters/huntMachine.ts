/**
 * huntMachine.ts
 * Pure state machine for the hunt: one state per charge, a reducer, and undo.
 * No signals, no UI, no persistence.
 *
 *   tame:    dormant → tamed,  zombie → tamed
 *   zombify: dormant → zombie, tamed  → zombie
 *   kill:    zombie  → killed
 *
 * Tame and kill can be undone. A zombify is not on the undo stack: the user
 * changes their mind by answering the other way.
 */

import type { HuntState } from './Monster.js';

export type HuntEvent = 'tame' | 'zombify' | 'kill';

const TRANSITIONS: Record<HuntEvent, Partial<Record<HuntState, HuntState>>> = {
  tame: { dormant: 'tamed', zombie: 'tamed' },
  zombify: { dormant: 'zombie', tamed: 'zombie' },
  kill: { zombie: 'killed' },
};

/** The state an event leads to, or null when the event is not allowed. */
export function nextState(state: HuntState, event: HuntEvent): HuntState | null {
  return TRANSITIONS[event][state] ?? null;
}

export interface UndoRecord {
  id: string;
  kind: 'tame' | 'kill';
  from: HuntState;
  to: HuntState;
}

export interface HuntSnapshot {
  states: Readonly<Record<string, HuntState>>;
  undo: readonly UndoRecord[];
}

export const EMPTY_HUNT: HuntSnapshot = { states: {}, undo: [] };

export type HuntAction =
  | { type: HuntEvent; id: string }
  | { type: 'undo' }
  | { type: 'reset' };

export function stateOf(snapshot: HuntSnapshot, id: string): HuntState {
  return snapshot.states[id] ?? 'dormant';
}

/** Index of the latest undo record that still matches the charge's state, or -1. */
function validUndoIndex(snapshot: HuntSnapshot): number {
  for (let i = snapshot.undo.length - 1; i >= 0; i--) {
    const record = snapshot.undo[i];
    if (record && stateOf(snapshot, record.id) === record.to) return i;
  }
  return -1;
}

/** The record "Undo" would revert right now, if any. */
export function pendingUndo(snapshot: HuntSnapshot): UndoRecord | undefined {
  const index = validUndoIndex(snapshot);
  return index === -1 ? undefined : snapshot.undo[index];
}

/**
 * Apply an action. An action that is not allowed returns the same snapshot
 * object, so callers can detect "nothing happened" by identity.
 */
export function huntReducer(snapshot: HuntSnapshot, action: HuntAction): HuntSnapshot {
  if (action.type === 'reset') return EMPTY_HUNT;

  if (action.type === 'undo') {
    const index = validUndoIndex(snapshot);
    const record = snapshot.undo[index];
    if (!record) return snapshot;
    return {
      states: { ...snapshot.states, [record.id]: record.from },
      undo: snapshot.undo.slice(0, index),
    };
  }

  const from = stateOf(snapshot, action.id);
  const to = nextState(from, action.type);
  if (to === null) return snapshot;

  const states = { ...snapshot.states, [action.id]: to };
  if (action.type === 'zombify') return { states, undo: snapshot.undo };
  return {
    states,
    undo: [...snapshot.undo, { id: action.id, kind: action.type, from, to }],
  };
}
