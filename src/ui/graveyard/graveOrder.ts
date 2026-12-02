import type { Monster } from '../../monsters/Monster.js';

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
