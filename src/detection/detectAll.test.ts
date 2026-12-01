/**
 * detectAll.test.ts
 * Unit tests for the detectAll orchestrator and the full demo fixture integration test.
 */

import { describe, it, expect } from 'vitest';
import { detectAll } from './detectAll.js';
import type { Transaction } from '../parser/types.js';
import { parseCsv } from '../parser/parseCsv.js';

import demoRaw from '../fixtures/demo-statement.SYNTHETIC.csv?raw';

function mkTxn(
  date: string,
  amount: number,
  desc: string,
  currency = 'USD',
  origAmount?: number,
  origCurrency?: string,
): Transaction {
  return {
    date,
    amount,
    currency,
    originalAmount: origAmount,
    originalCurrency: origCurrency,
    normalisedDescriptor: desc,
    rawDescriptor: desc.toUpperCase(),
    pending: false,
    refund: false,
    sourceLine: 1,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Unit tests for detectAll
// ─────────────────────────────────────────────────────────────────────────────
describe('detectAll — unit', () => {
  it('empty input → empty output', () => {
    expect(detectAll([])).toHaveLength(0);
  });

  it('single charge → no group', () => {
    expect(detectAll([mkTxn('2026-01-15', -1299, 'Grimbyte Cloud')])).toHaveLength(0);
  });

  it('two monthly charges → one group', () => {
    const txns = [
      mkTxn('2026-01-15', -1299, 'Grimbyte Cloud'),
      mkTxn('2026-02-15', -1299, 'Grimbyte Cloud'),
    ];
    const groups = detectAll(txns);
    expect(groups).toHaveLength(1);
    expect(groups[0].interval).toBe('monthly');
  });

  it('Ghost merchant → Ghost monster', () => {
    const txns = [
      mkTxn('2026-01-01', -499, 'Pmt 009182'),
      mkTxn('2026-02-01', -499, 'Pmt 009182'),
    ];
    const [g] = detectAll(txns);
    expect(g.monsters.some((m) => m.type === 'Ghost')).toBe(true);
  });

  it('Vampire → Vampire monster', () => {
    const txns = [
      mkTxn('2026-01-03', -799, 'Haunt & Stream', 'USD', 799, 'USD'),
      mkTxn('2026-02-03', -799, 'Haunt & Stream', 'USD', 799, 'USD'),
      mkTxn('2026-03-03', -999, 'Haunt & Stream', 'USD', 999, 'USD'),
      mkTxn('2026-04-03', -999, 'Haunt & Stream', 'USD', 999, 'USD'),
      mkTxn('2026-05-03', -999, 'Haunt & Stream', 'USD', 999, 'USD'),
    ];
    const [g] = detectAll(txns);
    expect(g.monsters.some((m) => m.type === 'Vampire')).toBe(true);
  });

  it('reversal pair dropped', () => {
    const txns = [
      mkTxn('2026-07-05', -1100, 'Nocturnal News'),
      mkTxn('2026-07-07',  1100, 'Nocturnal News'),
      mkTxn('2026-01-15', -1299, 'Grimbyte Cloud'),
      mkTxn('2026-02-15', -1299, 'Grimbyte Cloud'),
    ];
    const groups = detectAll(txns);
    expect(groups.every((g) => g.merchant !== 'Nocturnal News')).toBe(true);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// Demo fixture integration test (Task 12)
// ─────────────────────────────────────────────────────────────────────────────
describe('detectAll — demo fixture', () => {
  // Parse once
  const parseResult = parseCsv(demoRaw);
  if (parseResult.kind !== 'ParseSuccess') {
    throw new Error(`Demo fixture failed to parse: ${parseResult.kind}`);
  }
  const { transactions } = parseResult;
  const groups = detectAll(transactions);

  it('demo fixture parses with 0 errors', () => {
    expect(parseResult.errors).toHaveLength(0);
  });

  it('GRIMBYTE CLOUD: two monthly groups', () => {
    const gc = groups.filter((g) => g.merchant === 'Grimbyte Cloud');
    expect(gc).toHaveLength(2);
    expect(gc.every((g) => g.interval === 'monthly')).toBe(true);
  });

  it('GRIMBYTE CLOUD both groups are Doppelgangers of each other', () => {
    const gc = groups.filter((g) => g.merchant === 'Grimbyte Cloud');
    const [a, b] = gc;
    expect(a.monsters.some((m) => m.type === 'Doppelganger')).toBe(true);
    expect(b.monsters.some((m) => m.type === 'Doppelganger')).toBe(true);
    expect(a.doppelgangerIds).toContain(b.id);
    expect(b.doppelgangerIds).toContain(a.id);
  });

  it('HAUNT & STREAM: Vampire with from=799 to=999', () => {
    const hs = groups.find((g) => g.merchant === 'Haunt & Stream');
    expect(hs).toBeDefined();
    const v = hs!.monsters.find((m) => m.type === 'Vampire');
    expect(v).toBeDefined();
    expect(v!.vampire!.from).toBe(799);
    expect(v!.vampire!.to).toBe(999);
  });

  it('SPECTER ABROAD: no Vampire, amountNote set', () => {
    const sa = groups.find((g) => g.merchant === 'Specter Abroad');
    expect(sa).toBeDefined();
    expect(sa!.monsters.some((m) => m.type === 'Vampire')).toBe(false);
    expect(sa!.amountNote).toBe('Amount changed — may be currency conversion');
  });

  it('PMT 009182: Ghost monster', () => {
    const ghost = groups.find((g) => g.monsters.some((m) => m.type === 'Ghost'));
    expect(ghost).toBeDefined();
  });

  it('DUNGEON QUARTERLY: not in groups (quarterly cadence, not classified)', () => {
    expect(groups.some((g) => g.merchant === 'Dungeon Quarterly')).toBe(false);
  });

  it('NOCTURNAL NEWS reversal pair: not in groups', () => {
    expect(groups.some((g) => g.merchant === 'Nocturnal News')).toBe(false);
  });

  it('CRYPT FITNESS: monthly group, no monsters', () => {
    const cf = groups.find((g) => g.merchant === 'Crypt Fitness');
    expect(cf).toBeDefined();
    expect(cf!.interval).toBe('monthly');
    expect(cf!.monsters).toHaveLength(0);
    expect(cf!.annualCost).toBe(4500 * 12);
  });

  it('CRYPT FITNESS annualCost = 4500 × 12 = 54000', () => {
    const cf = groups.find((g) => g.merchant === 'Crypt Fitness')!;
    expect(cf.annualCost).toBe(54000);
  });

  it('all group ids are deterministic (run twice, same ids)', () => {
    const groups2 = detectAll(transactions);
    const ids1 = new Set(groups.map((g) => g.id));
    const ids2 = new Set(groups2.map((g) => g.id));
    expect([...ids1].sort()).toEqual([...ids2].sort());
  });
});
