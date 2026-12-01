/**
 * detection.property.test.ts
 * Property-based tests for the monster detector (fast-check).
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { detectAll } from './detectAll.js';
import type { Transaction } from '../parser/types.js';

// ─────────────────────────────────────────────────────────────────────────────
// Arbitraries
// ─────────────────────────────────────────────────────────────────────────────

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}

/** Generate a valid monthly date series for a given month day. */
function monthlyDates(startYear: number, startMonth: number, day: number, count: number): string[] {
  const result: string[] = [];
  let year = startYear;
  let month = startMonth;
  for (let i = 0; i < count; i++) {
    result.push(isoDate(year, month, day));
    month++;
    if (month > 12) { month = 1; year++; }
  }
  return result;
}

const arbitraryMerchant = fc.constantFrom(
  'Grimbyte Cloud', 'Haunt Stream', 'Wraith Reads', 'Specter News',
);

const arbitraryAmount = fc.integer({ min: -99999, max: -100 });

/** Generate a list of monthly transactions for one merchant. */
const arbitraryMonthlyGroup = fc.tuple(
  arbitraryMerchant,
  fc.integer({ min: 2023, max: 2025 }),
  fc.integer({ min: 1, max: 12 }),
  fc.integer({ min: 1, max: 28 }),
  arbitraryAmount,
  fc.integer({ min: 2, max: 6 }),
).map(([merchant, startYear, startMonth, day, amount, count]) => {
  const dates = monthlyDates(startYear, startMonth, day, count);
  return dates.map<Transaction>((date) => ({
    date,
    amount,
    currency: 'USD',
    normalisedDescriptor: merchant,
    rawDescriptor: merchant.toUpperCase(),
    pending: false,
    refund: false,
    sourceLine: 1,
  }));
});

/** Generate one-off transactions that do not form a recurring group. */
const arbitraryOneOff = fc.array(
  fc.tuple(
    fc.integer({ min: 2020, max: 2026 }),
    fc.integer({ min: 1, max: 12 }),
    fc.integer({ min: 1, max: 28 }),
    fc.integer({ min: -99999, max: -100 }),
    fc.constantFrom('Phantom Ticket', 'Ghost Fare', 'Specter Store'),
  ).map(([y, m, d, amount, merchant]) => ({
    date: isoDate(y, m, d),
    amount,
    currency: 'USD',
    normalisedDescriptor: merchant,
    rawDescriptor: merchant.toUpperCase(),
    pending: false,
    refund: false,
    sourceLine: 99,
  } satisfies Transaction)),
  { minLength: 0, maxLength: 5 },
);

/** A list of rows plus a shuffled copy; the permutation is driven by fast-check, so failures replay. */
function withShuffle(
  rows: fc.Arbitrary<Transaction[]>,
): fc.Arbitrary<{ rows: Transaction[]; shuffled: Transaction[] }> {
  return rows.chain((r) =>
    fc
      .shuffledSubarray(r, { minLength: r.length, maxLength: r.length })
      .map((shuffled) => ({ rows: r, shuffled })),
  );
}

/** One to three monthly groups concatenated (may share merchants). */
const arbitraryStatement = fc
  .array(arbitraryMonthlyGroup, { minLength: 1, maxLength: 3 })
  .map((groups) => groups.flat());

/** Result summary that keeps the output order (no re-sorting). */
function orderedSummary(groups: ReturnType<typeof detectAll>) {
  return groups.map((g) => ({
    id: g.id,
    merchant: g.merchant,
    interval: g.interval,
    annualCost: g.annualCost,
    monsterTypes: g.monsters.map((m) => m.type),
    txCount: g.transactions.length,
  }));
}

function normaliseGroups(groups: ReturnType<typeof detectAll>) {
  return [...groups]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((g) => ({
      id: g.id,
      merchant: g.merchant,
      interval: g.interval,
      annualCost: g.annualCost,
      monsterTypes: [...g.monsters.map((m) => m.type)].sort(),
    }));
}

// ─────────────────────────────────────────────────────────────────────────────
// PBT-D1 — Shuffling input rows does not change groups
// ─────────────────────────────────────────────────────────────────────────────
describe('PBT-D1 — shuffle invariance', () => {
  it('shuffling rows does not change ids, monsters, or annualCosts', () => {
    fc.assert(
      fc.property(withShuffle(arbitraryMonthlyGroup), ({ rows, shuffled }) => {
        expect(normaliseGroups(detectAll(shuffled))).toEqual(normaliseGroups(detectAll(rows)));
      }),
      { numRuns: 100 },
    );
  });

  it('shuffled rows give the same ids in the same order (several merchants)', () => {
    fc.assert(
      fc.property(withShuffle(arbitraryStatement), ({ rows, shuffled }) => {
        expect(orderedSummary(detectAll(shuffled))).toEqual(orderedSummary(detectAll(rows)));
      }),
      { numRuns: 100 },
    );
  });

  it('output is ordered by annualCost descending, then id', () => {
    fc.assert(
      fc.property(arbitraryStatement, (rows) => {
        const groups = detectAll(rows);
        for (let i = 1; i < groups.length; i++) {
          const prev = groups[i - 1];
          const curr = groups[i];
          if (!prev || !curr) continue;
          const ordered =
            prev.annualCost > curr.annualCost ||
            (prev.annualCost === curr.annualCost && prev.id <= curr.id);
          expect(ordered).toBe(true);
        }
      }),
      { numRuns: 100 },
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PBT-D5 — A missed charge does not create a Doppelganger
// ─────────────────────────────────────────────────────────────────────────────
describe('PBT-D5 — a missing charge inside a series', () => {
  it('does not create a Doppelganger and does not split the series', () => {
    fc.assert(
      fc.property(
        arbitraryMerchant,
        fc.integer({ min: 2023, max: 2025 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }),
        arbitraryAmount,
        fc.integer({ min: 4, max: 9 }),
        fc.nat(),
        (merchant, year, month, day, amount, count, pick) => {
          const dates = monthlyDates(year, month, day, count);
          // Drop one charge strictly inside the series (never the first or last).
          const missing = 1 + (pick % (count - 2));
          const rows = dates
            .filter((_, i) => i !== missing)
            .map<Transaction>((date, i) => ({
              date,
              amount,
              currency: 'USD',
              normalisedDescriptor: merchant,
              rawDescriptor: merchant.toUpperCase(),
              pending: false,
              refund: false,
              sourceLine: i + 1,
            }));
          const groups = detectAll(rows);
          expect(groups.length).toBeLessThanOrEqual(1);
          for (const g of groups) {
            expect(g.monsters.some((m) => m.type === 'Doppelganger')).toBe(false);
          }
        },
      ),
      { numRuns: 200 },
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PBT-D2 — Small date shifts keep groups stable
// ─────────────────────────────────────────────────────────────────────────────
describe('PBT-D2 — date shift invariance', () => {
  it('shifting each date by ±≤2 days within monthly band does not change group membership', () => {
    fc.assert(
      fc.property(
        arbitraryMonthlyGroup,
        fc.array(fc.integer({ min: -2, max: 2 }), { minLength: 0, maxLength: 20 }),
        (txns, shifts) => {
          const shifted = txns.map((t, i) => {
            const delta = shifts[i] ?? 0;
            const ms = Date.parse(t.date) + delta * 86_400_000;
            const d = new Date(ms);
            const date = `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
            return { ...t, date };
          });

          // Only proceed when ALL gaps in the shifted set remain in the monthly band
          const ss = [...shifted].sort((a, b) => a.date.localeCompare(b.date));
          for (let i = 1; i < ss.length; i++) {
            const days = Math.abs(Date.parse(ss[i].date) - Date.parse(ss[i - 1].date)) / 86_400_000;
            fc.pre(days >= 28 && days <= 33);
          }

          const orig = detectAll(txns);
          const shft = detectAll(shifted);
          expect(orig.length).toBe(shft.length);
          expect(orig.map((g) => g.merchant).sort()).toEqual(shft.map((g) => g.merchant).sort());
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PBT-D3 — Card-currency wobble never creates Vampire
// ─────────────────────────────────────────────────────────────────────────────
describe('PBT-D3 — card-currency wobble never creates Vampire', () => {
  it('changing only card amount while originalAmount stays constant never creates Vampire', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.tuple(
            fc.integer({ min: 2023, max: 2025 }),
            fc.integer({ min: 1, max: 12 }),
            fc.integer({ min: 1, max: 28 }),
            fc.integer({ min: 850, max: 950 }), // varying card amount (minor units)
          ),
          { minLength: 3, maxLength: 10 },
        ),
        (rows) => {
          const sortedDates = rows
            .map(([y, m, d]) => isoDate(y, m, d))
            .sort();
          // Build monthly charges: use sorted unique months
          const txns: Transaction[] = sortedDates.map((date, i) => ({
            date,
            amount: -(rows[i][3]), // varying card amount
            currency: 'GBP',
            originalAmount: 849, // constant original amount
            originalCurrency: 'EUR',
            normalisedDescriptor: 'Specter Abroad',
            rawDescriptor: 'SPECTER ABROAD',
            pending: false,
            refund: false,
            sourceLine: i + 1,
          }));
          const groups = detectAll(txns);
          for (const g of groups) {
            expect(g.monsters.some((m) => m.type === 'Vampire')).toBe(false);
          }
        },
      ),
      { numRuns: 100 },
    );
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// PBT-D4 — Adding unrelated one-offs does not change existing groups
// ─────────────────────────────────────────────────────────────────────────────
describe('PBT-D4 — unrelated one-offs do not affect existing groups', () => {
  it('adding one-off transactions does not change existing groups', () => {
    fc.assert(
      fc.property(arbitraryMonthlyGroup, arbitraryOneOff, (recurring, oneOffs) => {
        const withoutOneOffs = normaliseGroups(detectAll(recurring));
        const withOneOffs = normaliseGroups(detectAll([...recurring, ...oneOffs]));
        // All groups from without-one-offs should still appear
        for (const g of withoutOneOffs) {
          const match = withOneOffs.find((h) => h.id === g.id);
          expect(match).toBeDefined();
          if (match) {
            expect(match.annualCost).toBe(g.annualCost);
          }
        }
      }),
      { numRuns: 100 },
    );
  });
});
