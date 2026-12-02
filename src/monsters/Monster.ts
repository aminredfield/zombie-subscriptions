/**
 * Monster.ts
 * The runtime model of one recurring charge during the hunt.
 * Imports from detection/ only; nothing here knows about the UI.
 */

import type { MonsterType, RecurringCharge, Trap } from '../detection/types.js';
import { cardPaymentLabel } from '../import/merchantKey.js';

/** dormant → tamed | zombie → killed. Zombie is never detected from data. */
export type HuntState = 'dormant' | 'tamed' | 'zombie' | 'killed';

/**
 * Data-derived types, plus two the user creates: Zombie (their answer "no") and Trap
 * (a free trial they entered). Neither is ever detected from the statement.
 */
export type DisplayType = MonsterType | 'Zombie' | 'Trap';

export type Weapon = 'stake' | 'salt' | 'mirror' | 'silver' | 'key';

export interface Monster {
  id: string;
  /** What to call it. A Ghost shows its raw statement text, a Trap its service name. */
  name: string;
  /** Data-derived types in priority order, then Zombie when the user said "no". A Trap is ['Trap']. */
  types: DisplayType[];
  charge: RecurringCharge;
  state: HuntState;
  /** Set for a user-entered Trap. */
  trap?: Trap;
}

/** When several data-derived types apply, they are listed and armed in this order. */
export const DATA_TYPE_PRIORITY: readonly MonsterType[] = ['Vampire', 'Doppelganger', 'Ghost'];

const WEAPON_FOR: Record<DisplayType, Weapon> = {
  Vampire: 'stake',
  Doppelganger: 'mirror',
  Ghost: 'salt',
  Zombie: 'silver',
  Trap: 'key',
};

/** Types the data gives the charge, in priority order, without duplicates. */
export function dataTypesOf(charge: RecurringCharge): MonsterType[] {
  const present = new Set(charge.monsters.map((m) => m.type));
  return DATA_TYPE_PRIORITY.filter((t) => present.has(t));
}

/**
 * The raw statement text a Ghost goes by: the most common raw descriptor of its
 * charges ("PMT 009182"), not the normalised "Pmt" that lost its digits.
 */
export function ghostName(charge: RecurringCharge): string {
  const counts = new Map<string, number>();
  for (const t of charge.transactions) {
    const raw = t.rawDescriptor.trim();
    if (raw !== '') counts.set(raw, (counts.get(raw) ?? 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const raw = ranked[0]?.[0] ?? charge.merchant;
  // A card payment keyed by its merchant id reads as "Card payment · merchant …1882".
  return cardPaymentLabel(raw) ?? raw;
}

export function toMonster(charge: RecurringCharge, state: HuntState, trap?: Trap): Monster {
  const types: DisplayType[] = trap ? ['Trap'] : dataTypesOf(charge);
  if (state === 'zombie' || state === 'killed') types.push('Zombie');
  const name = trap ? trap.service : types.includes('Ghost') ? ghostName(charge) : (cardPaymentLabel(charge.merchant) ?? charge.merchant);
  return { id: charge.id, name, types, charge, state, ...(trap ? { trap } : {}) };
}

/** The weapon for a monster. A Trap gets the key; otherwise a data-derived type wins over Zombie. */
export function weaponFor(types: readonly DisplayType[]): Weapon {
  if (types.includes('Trap')) return 'key';
  const first = DATA_TYPE_PRIORITY.find((t) => types.includes(t));
  return WEAPON_FOR[first ?? 'Zombie'];
}

/** The type that names the monster in headings and art. */
export function primaryType(types: readonly DisplayType[]): DisplayType | null {
  if (types.includes('Trap')) return 'Trap';
  return DATA_TYPE_PRIORITY.find((t) => types.includes(t)) ?? (types.includes('Zombie') ? 'Zombie' : null);
}
export const WEAPON_NAME: Record<Weapon, string> = {
  stake: 'Wooden stake',
  salt: 'Salt',
  mirror: 'Mirror',
  silver: 'Silver',
  key: 'Key',
};
