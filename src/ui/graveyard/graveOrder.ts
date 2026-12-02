import type { Monster } from '../../monsters/Monster.js';
import { formatMoney } from '../../utils/currency.js';

export interface GraveOrder {
  /** Dormant or Zombie graves that carry a monster type, highest annual cost first. */
  hunting: Monster[];
  /** Dormant graves with no monster type: regular subscriptions, highest annual cost first. */
  sleeping: Monster[];
  tamed: Monster[];
  laidToRest: Monster[];
}

/** Highest annual cost first; the id breaks ties so the order never jumps. */
function byAnnualCost(a: Monster, b: Monster): number {
  if (a.charge.annualCost !== b.charge.annualCost) return b.charge.annualCost - a.charge.annualCost;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Where each grave goes on the graveyard screen. Graves with a monster come
 * first, then the sleeping regular subscriptions. Tamed and laid-to-rest graves
 * keep the store's order. Pure; does not touch the store.
 */
export function orderGraves(monsters: readonly Monster[]): GraveOrder {
  const hunting: Monster[] = [];
  const sleeping: Monster[] = [];
  const tamed: Monster[] = [];
  const laidToRest: Monster[] = [];
  for (const m of monsters) {
    if (m.state === 'tamed') tamed.push(m);
    else if (m.state === 'killed') laidToRest.push(m);
    else if (m.types.length > 0) hunting.push(m);
    else sleeping.push(m);
  }
  hunting.sort(byAnnualCost);
  sleeping.sort(byAnnualCost);
  return { hunting, sleeping, tamed, laidToRest };
}

/**
 * "7 graves · $1,234.56 a year at stake": every grave, and what the ones still
 * haunting (not tamed, not laid to rest) cost per year. Currencies are never
 * added together.
 */
export function graveSummary(monsters: readonly Monster[]): string {
  const count = monsters.length === 1 ? '1 grave' : `${monsters.length} graves`;
  const totals = new Map<string, number>();
  for (const m of monsters) {
    if (m.state !== 'dormant' && m.state !== 'zombie') continue;
    totals.set(m.charge.currency, (totals.get(m.charge.currency) ?? 0) + m.charge.annualCost);
  }
  if (totals.size === 0) return `${count} · nothing left at stake`;
  const money = [...totals.entries()]
    .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a < b ? -1 : 1))
    .map(([currency, minor]) => formatMoney(minor, currency))
    .join(' + ');
  return `${count} · ${money} a year at stake`;
}