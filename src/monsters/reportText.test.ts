import { describe, it, expect, beforeEach } from 'vitest';
import { buildReportText } from './reportText.js';
import { toMonster, ghostName, weaponFor, primaryType } from './Monster.js';
import { kill, monsters, resetHunt, saved, startHunt, tame, zombify } from './monsterStore.js';
import { addTrap, traps } from '../traps/trapStore.js';
import { beginSession, finishParsing, resetSession } from './parseSession.js';
import { ghost, mkCharge } from '../test/factories.js';
import demoCsv from '../fixtures/demo-statement.SYNTHETIC.csv?raw';
import type { Trap } from '../detection/types.js';

const NOW = new Date(2026, 2, 15);

describe('report text', () => {
  it('summarises counts and saved per year per currency', () => {
    const list = [
      toMonster(mkCharge({ id: 'a', merchant: 'Haunt & Stream', amount: 999 }), 'killed'),
      toMonster(mkCharge({ id: 'b', merchant: 'Wraith Reads', amount: 849, currency: 'EUR' }), 'killed'),
      toMonster(mkCharge({ id: 'c', merchant: 'Crypt Fitness' }), 'tamed'),
      toMonster(mkCharge({ id: 'd', merchant: 'Grimbyte Cloud' }), 'dormant'),
      toMonster(mkCharge({ id: 'e', merchant: 'Vexa Play' }), 'zombie'),
    ];
    const text = buildReportText(list, NOW);
    expect(text).toContain('Monsters killed: 2');
    expect(text).toContain('Tamed: 1');
    expect(text).toContain('Still haunting you: 2');
    expect(text).toContain('  EUR: €101.88');
    expect(text).toContain('  USD: $119.88');
    expect(text).toContain('- Haunt & Stream: $119.88 / year');
    expect(text).toContain('March 15, 2026');
  });

  it('says "Nothing yet" when nothing is killed, and has no Killed section', () => {
    const text = buildReportText([toMonster(mkCharge({ id: 'a' }), 'dormant')], NOW);
    expect(text).toContain('Monsters killed: 0');
    expect(text).toContain('  Nothing yet');
    expect(text).not.toContain('\nKilled');
  });

  it('never adds currencies together', () => {
    const list = [
      toMonster(mkCharge({ id: 'a', amount: 1000, currency: 'USD' }), 'killed'),
      toMonster(mkCharge({ id: 'b', amount: 1000, currency: 'EUR' }), 'killed'),
    ];
    const text = buildReportText(list, NOW);
    expect(text).toContain('USD: $120.00');
    expect(text).toContain('EUR: €120.00');
    expect(text).not.toContain('240');
  });

  it('lists a Ghost as an unrecognised charge, not by its statement text', () => {
    const g = toMonster(
      mkCharge({ id: 'g', merchant: 'Pmt', amount: 499, rawDescriptor: 'PMT 009182', monsters: [ghost()] }),
      'killed',
    );
    const text = buildReportText([g], NOW);
    expect(text).toContain('- an unrecognised charge: $59.88 / year');
    expect(text).not.toContain('PMT 009182');
    expect(text).not.toContain('Pmt');
  });

  it('holds no statement rows: demo report has no raw descriptors, dates or per-charge amounts', () => {
    resetSession();
    beginSession(demoCsv);
    finishParsing();
    for (const m of monsters.value) {
      zombify(m.id);
      kill(m.id);
    }
    const text = buildReportText(monsters.value, NOW);
    expect(text).toContain('Monsters killed:');
    for (const forbidden of ['PMT 009182', 'GRIMBYTE CLOUD', 'HAUNT & STREAM', '2026-01', '2026-02', '12.99', '-12.99', '7.99']) {
      expect(text, forbidden).not.toContain(forbidden);
    }
    // Only the report's own date appears.
    expect(text.match(/\d{4}/g)).toEqual(['2026']);
    resetSession();
  });

  it('ends with a note that it holds no statement rows', () => {
    expect(buildReportText([], NOW).endsWith('This summary holds no statement rows.')).toBe(true);
  });
});

describe('monster names and the Trap type', () => {
  it('a Ghost goes by its raw statement text', () => {
    const c = mkCharge({ id: 'g', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] });
    expect(ghostName(c)).toBe('PMT 009182');
    expect(toMonster(c, 'dormant').name).toBe('PMT 009182');
  });

  it('a non-Ghost goes by its normalised merchant', () => {
    expect(toMonster(mkCharge({ id: 'a', merchant: 'Wraith Reads' }), 'dormant').name).toBe('Wraith Reads');
  });

  it('picks the most common raw descriptor, ties alphabetically', () => {
    const c = mkCharge({ id: 'g', merchant: 'Pmt', monsters: [ghost()] });
    c.transactions = [
      { ...c.transactions[0], rawDescriptor: 'PMT 2' },
      { ...c.transactions[1], rawDescriptor: 'PMT 1' },
      { ...c.transactions[2], rawDescriptor: 'PMT 2' },
    ];
    expect(ghostName(c)).toBe('PMT 2');
  });
});

describe('traps in the hunt', () => {
  const trap: Trap = {
    id: 'trap1',
    service: 'Vexa Play',
    trialEndDate: '2026-03-20',
    price: 999,
    currency: 'USD',
    interval: 'monthly',
  };

  beforeEach(() => {
    resetHunt();
  });

  it('a trap is its own monster with the key', () => {
    startHunt([]);
    addTrap(trap);
    const m = monsters.value[0];
    expect(m?.types).toEqual(['Trap']);
    expect(m?.name).toBe('Vexa Play');
    expect(m?.trap).toEqual(trap);
    expect(weaponFor(m?.types ?? [])).toBe('key');
    expect(primaryType(m?.types ?? [])).toBe('Trap');
  });

  it('the key wins even after the user says no', () => {
    startHunt([]);
    addTrap(trap);
    zombify('trap1');
    expect(monsters.value[0]?.types).toEqual(['Trap', 'Zombie']);
    expect(weaponFor(monsters.value[0]?.types ?? [])).toBe('key');
  });

  it('killing a monthly trap adds price × 12 to Saved per year', () => {
    startHunt([]);
    addTrap(trap);
    zombify('trap1');
    kill('trap1');
    expect(saved.value).toEqual([{ currency: 'USD', minor: 11988, count: 1 }]);
  });

  it('killing a yearly trap adds price × 1', () => {
    startHunt([]);
    addTrap({ ...trap, id: 'trap2', price: 4999, interval: 'yearly' });
    zombify('trap2');
    kill('trap2');
    expect(saved.value).toEqual([{ currency: 'USD', minor: 4999, count: 1 }]);
  });

  it('taming a trap never counts as saved', () => {
    startHunt([]);
    addTrap(trap);
    tame('trap1');
    expect(saved.value).toEqual([]);
  });

  it('a trap in another currency stays in its own line', () => {
    startHunt([mkCharge({ id: 'a', amount: 1000 })]);
    zombify('a');
    kill('a');
    addTrap({ ...trap, currency: 'EUR' });
    zombify('trap1');
    kill('trap1');
    expect(saved.value.map((e) => e.currency)).toEqual(['EUR', 'USD']);
  });

  it('traps come after the detected charges and are cleared by a new hunt', () => {
    startHunt([mkCharge({ id: 'a' })]);
    addTrap(trap);
    expect(monsters.value.map((m) => m.id)).toEqual(['a', 'trap1']);
    startHunt([mkCharge({ id: 'b' })]);
    expect(traps.value).toEqual([]);
    expect(monsters.value.map((m) => m.id)).toEqual(['b']);
  });
});
