/**
 * savedCounter.ts
 * "Saved per year": the annual cost of killed monsters, one total per currency.
 * Different currencies are never added together. Tamed, zombie and dormant
 * monsters are never counted.
 */

import { formatMoney } from '../utils/currency.js';
import type { Monster } from './Monster.js';

export interface SavedEntry {
  currency: string;
  /** Integer minor units per year. */
  minor: number;
  /** How many killed monsters make up this total. */
  count: number;
}

/** Per-currency totals of killed monsters, sorted by currency code (empty last). */
export function savedPerYear(monsters: readonly Monster[]): SavedEntry[] {
  const totals = new Map<string, SavedEntry>();
  for (const m of monsters) {
    if (m.state !== 'killed') continue;
    const { currency, annualCost } = m.charge;
    const entry = totals.get(currency) ?? { currency, minor: 0, count: 0 };
    entry.minor += annualCost;
    entry.count += 1;
    totals.set(currency, entry);
  }
  return [...totals.values()].sort((a, b) => {
    if (a.currency === b.currency) return 0;
    if (a.currency === '') return 1;
    if (b.currency === '') return -1;
    return a.currency < b.currency ? -1 : 1;
  });
}

/** "$155.88 · €101.88", or "Nothing yet" when no monster is dead. */
export function formatSaved(entries: readonly SavedEntry[]): string {
  if (entries.length === 0) return 'Nothing yet';
  return entries.map((e) => formatMoney(e.minor, e.currency)).join(' · ');
}
