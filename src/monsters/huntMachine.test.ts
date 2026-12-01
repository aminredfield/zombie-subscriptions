import { describe, it, expect } from 'vitest';
import {
  EMPTY_HUNT,
  huntReducer,
  nextState,
  pendingUndo,
  stateOf,
  type HuntAction,
  type HuntSnapshot,
} from './huntMachine.js';
import type { HuntState } from './Monster.js';

function run(actions: HuntAction[], from: HuntSnapshot = EMPTY_HUNT): HuntSnapshot {
  return actions.reduce(huntReducer, from);
}

describe('nextState (pure transitions)', () => {
  const table: Array<[HuntState, 'tame' | 'zombify' | 'kill', HuntState | null]> = [
    ['dormant', 'tame', 'tamed'],
    ['dormant', 'zombify', 'zombie'],
    ['dormant', 'kill', null],
    ['tamed', 'tame', null],
    ['tamed', 'zombify', 'zombie'],
    ['tamed', 'kill', null],
    ['zombie', 'tame', 'tamed'],
    ['zombie', 'zombify', null],
    ['zombie', 'kill', 'killed'],
    ['killed', 'tame', null],
    ['killed', 'zombify', null],
    ['killed', 'kill', null],
  ];
  it.each(table)('%s + %s → %s', (from, event, to) => {
    expect(nextState(from, event)).toBe(to);
  });
});

describe('huntReducer', () => {
  it('every charge starts dormant', () => {
    expect(stateOf(EMPTY_HUNT, 'a')).toBe('dormant');
  });

  it('dormant → zombie → killed', () => {
    const s = run([{ type: 'zombify', id: 'a' }, { type: 'kill', id: 'a' }]);
    expect(stateOf(s, 'a')).toBe('killed');
  });

  it('cannot kill a dormant or tamed charge', () => {
    expect(huntReducer(EMPTY_HUNT, { type: 'kill', id: 'a' })).toBe(EMPTY_HUNT);
    const tamed = run([{ type: 'tame', id: 'a' }]);
    expect(huntReducer(tamed, { type: 'kill', id: 'a' })).toBe(tamed);
  });

  it('an invalid action returns the same snapshot object', () => {
    const s = run([{ type: 'tame', id: 'a' }]);
    expect(huntReducer(s, { type: 'tame', id: 'a' })).toBe(s);
  });

  it('a killed charge stays killed', () => {
    const s = run([{ type: 'zombify', id: 'a' }, { type: 'kill', id: 'a' }]);
    expect(huntReducer(s, { type: 'tame', id: 'a' })).toBe(s);
    expect(huntReducer(s, { type: 'zombify', id: 'a' })).toBe(s);
  });

  it('changes of mind: tamed → zombie and zombie → tamed', () => {
    const s = run([{ type: 'tame', id: 'a' }, { type: 'zombify', id: 'a' }]);
    expect(stateOf(s, 'a')).toBe('zombie');
    expect(stateOf(huntReducer(s, { type: 'tame', id: 'a' }), 'a')).toBe('tamed');
  });

  it('charges are independent', () => {
    const s = run([{ type: 'tame', id: 'a' }, { type: 'zombify', id: 'b' }]);
    expect(stateOf(s, 'a')).toBe('tamed');
    expect(stateOf(s, 'b')).toBe('zombie');
    expect(stateOf(s, 'c')).toBe('dormant');
  });

  it('never mutates the previous snapshot', () => {
    const before = run([{ type: 'zombify', id: 'a' }]);
    const frozen = Object.freeze({ states: Object.freeze({ ...before.states }), undo: Object.freeze([...before.undo]) });
    expect(() => huntReducer(frozen, { type: 'kill', id: 'a' })).not.toThrow();
    expect(stateOf(frozen, 'a')).toBe('zombie');
  });

  it('reset clears states and undo', () => {
    const s = run([{ type: 'zombify', id: 'a' }, { type: 'kill', id: 'a' }, { type: 'reset' }]);
    expect(s).toBe(EMPTY_HUNT);
  });
});

describe('undo', () => {
  it('undoes the last kill back to zombie', () => {
    const s = run([{ type: 'zombify', id: 'a' }, { type: 'kill', id: 'a' }, { type: 'undo' }]);
    expect(stateOf(s, 'a')).toBe('zombie');
  });

  it('undoes taming back to dormant', () => {
    const s = run([{ type: 'tame', id: 'a' }, { type: 'undo' }]);
    expect(stateOf(s, 'a')).toBe('dormant');
  });

  it('undoing taming from a zombie returns to zombie', () => {
    const s = run([{ type: 'zombify', id: 'a' }, { type: 'tame', id: 'a' }, { type: 'undo' }]);
    expect(stateOf(s, 'a')).toBe('zombie');
  });

  it('undo steps back through several actions, newest first', () => {
    const s = run([
      { type: 'zombify', id: 'a' },
      { type: 'kill', id: 'a' },
      { type: 'tame', id: 'b' },
      { type: 'undo' },
    ]);
    expect(stateOf(s, 'b')).toBe('dormant');
    expect(stateOf(s, 'a')).toBe('killed');
    expect(stateOf(huntReducer(s, { type: 'undo' }), 'a')).toBe('zombie');
  });

  it('undo with nothing to undo returns the same snapshot', () => {
    expect(huntReducer(EMPTY_HUNT, { type: 'undo' })).toBe(EMPTY_HUNT);
  });

  it('a stale record is skipped: tame, then change mind, then undo does not resurrect it', () => {
    const s = run([{ type: 'tame', id: 'a' }, { type: 'zombify', id: 'a' }]);
    expect(pendingUndo(s)).toBeUndefined();
    expect(huntReducer(s, { type: 'undo' })).toBe(s);
  });

  it('a stale record does not hide an older valid one', () => {
    const s = run([
      { type: 'zombify', id: 'a' },
      { type: 'kill', id: 'a' },
      { type: 'tame', id: 'b' },
      { type: 'zombify', id: 'b' },
    ]);
    expect(pendingUndo(s)?.id).toBe('a');
    expect(stateOf(huntReducer(s, { type: 'undo' }), 'a')).toBe('zombie');
  });

  it('zombify is not undoable', () => {
    const s = run([{ type: 'zombify', id: 'a' }]);
    expect(pendingUndo(s)).toBeUndefined();
  });

  it('pendingUndo describes the latest valid action', () => {
    const s = run([{ type: 'zombify', id: 'a' }, { type: 'kill', id: 'a' }]);
    expect(pendingUndo(s)).toEqual({ id: 'a', kind: 'kill', from: 'zombie', to: 'killed' });
  });
});
