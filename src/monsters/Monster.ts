/**
 * Monster.ts
 * The runtime model of one recurring charge during the hunt.
 * Imports from detection/ only; nothing here knows about the UI.
 */

import type { MonsterType, RecurringCharge } from '../detection/types.js';

/** dormant → tamed | zombie → killed. Zombie is never detected from data. */
export type HuntState = 'dormant' | 'tamed' | 'zombie' | 'killed';

/** Data-derived types plus Zombie, which only the user's answer creates. */
export type DisplayType = MonsterType | 'Zombie';

export type Weapon = 'stake' | 'salt' | 'mirror' | 'silver';

export interface Monster {
  id: string;
  /** Data-derived types in priority order, then Zombie when the user said "no". */
  types: DisplayType[];
  charge: RecurringCharge;
  state: HuntState;
}

/** When several data-derived types apply, they are listed and armed in this order. */
export const DATA_TYPE_PRIORITY: readonly MonsterType[] = ['Vampire', 'Doppelganger', 'Ghost'];

const WEAPON_FOR: Record<DisplayType, Weapon> = {
  Vampire: 'stake',
  Doppelganger: 'mirror',
  Ghost: 'salt',
  Zombie: 'silver',
};

/** Types the data gives the charge, in priority order, without duplicates. */
export function dataTypesOf(charge: RecurringCharge): MonsterType[] {
  const present = new Set(charge.monsters.map((m) => m.type));
  return DATA_TYPE_PRIORITY.filter((t) => present.has(t));
}

export function toMonster(charge: RecurringCharge, state: HuntState): Monster {
  const types: DisplayType[] = dataTypesOf(charge);
  if (state === 'zombie' || state === 'killed') types.push('Zombie');
  return { id: charge.id, types, charge, state };
}

/** The weapon for a monster. A data-derived type wins over Zombie. */
export function weaponFor(types: readonly DisplayType[]): Weapon {
  const first = DATA_TYPE_PRIORITY.find((t) => types.includes(t));
  return WEAPON_FOR[first ?? 'Zombie'];
}

/** The type that names the monster in headings and art. */
export function primaryType(types: readonly DisplayType[]): DisplayType | null {
  return DATA_TYPE_PRIORITY.find((t) => types.includes(t)) ?? (types.includes('Zombie') ? 'Zombie' : null);
}

export const WEAPON_NAME: Record<Weapon, string> = {
  stake: 'Wooden stake',
  salt: 'Salt',
  mirror: 'Mirror',
  silver: 'Silver',
};
