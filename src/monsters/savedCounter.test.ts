import { describe, it, expect, beforeEach } from 'vitest';
import { savedPerYear, formatSaved } from './savedCounter.js';
import { dataTypesOf, primaryType, toMonster, weaponFor } from './Monster.js';
import {
  charges,
  kill,
  monsters,
  resetHunt,
  saved,
  startHunt,
  tame,
  undo,
  undoRecord,
  zombify,
} from './monsterStore.js';
import { doppelganger, ghost, mkCharge, vampire } from '../test/factories.js';

describe('savedPerYear', () => {
  it('counts only killed monsters', () => {
    const c = (id: string) => mkCharge({ id, amount: 1000 });
    const list = [
      toMonster(c('a'), 'dormant'),
      toMonster(c('b'), 'tamed'),
      toMonster(c('c'), 'zombie'),
      toMonster(c('d'), 'killed'),
    ];
    expect(savedPerYear(list)).toEqual([{ currency: 'USD', minor: 12000, count: 1 }]);
  });

  it('annualises by interval: weekly × 52, monthly × 12, yearly × 1', () => {
    const list = [
      toMonster(mkCharge({ id: 'w', amount: 500, interval: 'weekly' }), 'killed'),
      toMonster(mkCharge({ id: 'm', amount: 1000, interval: 'monthly' }), 'killed'),
      toMonster(mkCharge({ id: 'y', amount: 4999, interval: 'yearly' }), 'killed'),
    ];
    expect(savedPerYear(list)[0]?.minor).toBe(500 * 52 + 1000 * 12 + 4999);
  });

  it('never adds different currencies together', () => {
    const list = [
      toMonster(mkCharge({ id: 'a', amount: 1299, currency: 'USD' }), 'killed'),
      toMonster(mkCharge({ id: 'b', amount: 849, currency: 'EUR' }), 'killed'),
    ];
    const entries = savedPerYear(list);
    expect(entries).toEqual([
      { currency: 'EUR', minor: 10188, count: 1 },
      { currency: 'USD', minor: 15588, count: 1 },
    ]);
    expect(formatSaved(entries)).toBe('€101.88 · $155.88');
  });

  it('sums charges of the same currency', () => {
    const list = [
      toMonster(mkCharge({ id: 'a', amount: 1000 }), 'killed'),
      toMonster(mkCharge({ id: 'b', amount: 500 }), 'killed'),
    ];
    expect(savedPerYear(list)).toEqual([{ currency: 'USD', minor: 18000, count: 2 }]);
  });

  it('puts an empty currency last and formats it as a plain number', () => {
    const list = [
      toMonster(mkCharge({ id: 'a', amount: 1000, currency: '' }), 'killed'),
      toMonster(mkCharge({ id: 'b', amount: 1000, currency: 'USD' }), 'killed'),
    ];
    const entries = savedPerYear(list);
    expect(entries.map((e) => e.currency)).toEqual(['USD', '']);
    expect(formatSaved(entries)).toBe('$120.00 · 120.00');
  });

  it('says "Nothing yet" when nothing is dead', () => {
    expect(formatSaved([])).toBe('Nothing yet');
  });
});

describe('monster model', () => {
  it('lists data-derived types in priority order', () => {
    const c = mkCharge({ id: 'a', monsters: [ghost(), doppelganger(), vampire()] });
    expect(dataTypesOf(c)).toEqual(['Vampire', 'Doppelganger', 'Ghost']);
  });

  it('adds Zombie only once the user said no', () => {
    const c = mkCharge({ id: 'a', monsters: [vampire()] });
    expect(toMonster(c, 'dormant').types).toEqual(['Vampire']);
    expect(toMonster(c, 'tamed').types).toEqual(['Vampire']);
    expect(toMonster(c, 'zombie').types).toEqual(['Vampire', 'Zombie']);
    expect(toMonster(c, 'killed').types).toEqual(['Vampire', 'Zombie']);
  });

  it('a charge with no data type is dormant and has no type', () => {
    const m = toMonster(mkCharge({ id: 'a' }), 'dormant');
    expect(m.types).toEqual([]);
    expect(primaryType(m.types)).toBeNull();
  });

  it('chooses the weapon: stake, salt, mirror, silver', () => {
    expect(weaponFor(['Vampire'])).toBe('stake');
    expect(weaponFor(['Ghost'])).toBe('salt');
    expect(weaponFor(['Doppelganger'])).toBe('mirror');
    expect(weaponFor(['Zombie'])).toBe('silver');
  });

  it('a data-derived type wins over Zombie', () => {
    expect(weaponFor(['Ghost', 'Zombie'])).toBe('salt');
    expect(weaponFor(['Vampire', 'Ghost', 'Zombie'])).toBe('stake');
    expect(weaponFor(['Doppelganger', 'Ghost', 'Zombie'])).toBe('mirror');
  });
});

describe('monster store', () => {
  beforeEach(() => {
    resetHunt();
  });

  it('starts every charge dormant and saves nothing', () => {
    startHunt([mkCharge({ id: 'a' }), mkCharge({ id: 'b', merchant: 'Wraith Reads' })]);
    expect(monsters.value.map((m) => m.state)).toEqual(['dormant', 'dormant']);
    expect(saved.value).toEqual([]);
  });

  it('taming never counts as saved', () => {
    startHunt([mkCharge({ id: 'a', amount: 1000 })]);
    tame('a');
    expect(monsters.value[0]?.state).toBe('tamed');
    expect(saved.value).toEqual([]);
  });

  it('a zombie is not saved until killed', () => {
    startHunt([mkCharge({ id: 'a', amount: 1000 })]);
    zombify('a');
    expect(saved.value).toEqual([]);
    kill('a');
    expect(saved.value).toEqual([{ currency: 'USD', minor: 12000, count: 1 }]);
  });

  it('cannot kill without answering "no" first', () => {
    startHunt([mkCharge({ id: 'a', amount: 1000 })]);
    kill('a');
    expect(monsters.value[0]?.state).toBe('dormant');
    expect(saved.value).toEqual([]);
  });

  it('undo lowers the counter again', () => {
    startHunt([mkCharge({ id: 'a', amount: 1000 }), mkCharge({ id: 'b', amount: 500, merchant: 'Wraith Reads' })]);
    zombify('a');
    zombify('b');
    kill('a');
    kill('b');
    expect(saved.value[0]?.minor).toBe(18000);
    undo();
    expect(saved.value[0]?.minor).toBe(12000);
    undo();
    expect(saved.value).toEqual([]);
    expect(monsters.value.map((m) => m.state)).toEqual(['zombie', 'zombie']);
  });

  it('undoRecord names the pending undo', () => {
    startHunt([mkCharge({ id: 'a' })]);
    expect(undoRecord.value).toBeUndefined();
    tame('a');
    expect(undoRecord.value).toMatchObject({ id: 'a', kind: 'tame' });
  });

  it('startHunt replaces the previous hunt', () => {
    startHunt([mkCharge({ id: 'a' })]);
    zombify('a');
    kill('a');
    startHunt([mkCharge({ id: 'b' })]);
    expect(charges.value.map((c) => c.id)).toEqual(['b']);
    expect(saved.value).toEqual([]);
    expect(undoRecord.value).toBeUndefined();
  });
});
