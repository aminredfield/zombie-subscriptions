/**
 * detectDoppelganger.ts
 * Identify duplicate subscriptions across RecurringCharge groups.
 *
 * A group is a Doppelganger when:
 *  1. another group of the same service (same normalised merchant, or two
 *     merchants mapped to one service in the fictional known-merchant map)
 *     is active in the same period, OR
 *  2. the merchant billed the same amount twice on the same day inside the
 *     group (double charge).
 *
 * Two series of one merchant that never overlap in time (one ends before the
 * other starts, e.g. cancel and resubscribe) are NOT Doppelgangers.
 *
 * Pure: inputs are not mutated; new objects are returned.
 */

import type { Monster, RecurringCharge } from './types.js';
import { KNOWN_MERCHANT_ALIASES } from './knownMerchants.js';

/** Resolve a merchant name to its canonical service key (if mapped). */
function canonicalKey(merchant: string): string {
  return KNOWN_MERCHANT_ALIASES.get(merchant) ?? merchant;
}

function span(c: RecurringCharge): { first: string; last: string } {
  let first = '';
  let last = '';
  for (const t of c.transactions) {
    if (first === '' || t.date < first) first = t.date;
    if (t.date > last) last = t.date;
  }
  return { first, last };
}

/** True when both groups have charges in a shared period. */
function overlaps(a: RecurringCharge, b: RecurringCharge): boolean {
  const sa = span(a);
  const sb = span(b);
  return sa.first <= sb.last && sb.first <= sa.last;
}

/** Dates on which the group holds two or more charges of the same amount. */
export function findDoubleChargeDates(c: RecurringCharge): string[] {
  const counts = new Map<string, { date: string; n: number }>();
  for (const t of c.transactions) {
    const key = `${t.date}|${t.amount}`;
    const entry = counts.get(key);
    if (entry) entry.n++;
    else counts.set(key, { date: t.date, n: 1 });
  }
  const dates = new Set<string>();
  for (const { date, n } of counts.values()) {
    if (n > 1) dates.add(date);
  }
  return [...dates].sort();
}

/**
 * Annotate charges with Doppelganger monsters where applicable.
 * Returns new objects; the input array and its elements are left untouched.
 */
export function detectDoppelgangers(charges: readonly RecurringCharge[]): RecurringCharge[] {
  const buckets = new Map<string, RecurringCharge[]>();
  for (const c of charges) {
    const key = canonicalKey(c.merchant);
    const bucket = buckets.get(key);
    if (bucket) bucket.push(c);
    else buckets.set(key, [c]);
  }

  return charges.map((c) => {
    const siblings = (buckets.get(canonicalKey(c.merchant)) ?? [])
      .filter((other) => other.id !== c.id && overlaps(c, other))
      .map((other) => other.id)
      .sort();
    const doubleDates = findDoubleChargeDates(c);

    if (siblings.length === 0 && doubleDates.length === 0) return c;

    const monster: Monster = { type: 'Doppelganger', doppelgangerIds: siblings };
    if (doubleDates.length > 0) monster.doubleChargeDates = doubleDates;

    return {
      ...c,
      monsters: [...c.monsters.filter((m) => m.type !== 'Doppelganger'), monster],
      ...(siblings.length > 0 ? { doppelgangerIds: siblings } : {}),
    };
  });
}
