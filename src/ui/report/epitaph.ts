import { weaponFor, type Monster, type Weapon } from '../../monsters/Monster.js';
import { formatMoney } from '../../utils/currency.js';

/** What each monster did, and what was done to it. */
const WORDS: Record<Weapon, { did: string; deed: string }> = {
  stake: { did: 'drank', deed: 'staked' },
  salt: { did: 'haunted you for', deed: 'salted' },
  mirror: { did: 'doubled up on', deed: 'shattered' },
  key: { did: 'would have cost', deed: 'locked out' },
  silver: { did: 'fed on', deed: 'silvered' },
};

/** "Dec 2" in the user's calendar. */
export function shortDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** The line under the name: "drank $119.88 a year, staked Dec 2". */
export function epitaphLine(monster: Monster, killedOn: Date): string {
  const words = WORDS[weaponFor(monster.types)];
  const amount = formatMoney(monster.charge.annualCost, monster.charge.currency);
  return `${words.did} ${amount} a year, ${words.deed} ${shortDate(killedOn)}`;
}

/**
 * "Haunt & Stream — drank $119.88 a year, staked Dec 2". Nothing persists between
 * sessions, so every kill happened today: the date is the day of the hunt.
 */
export function epitaph(monster: Monster, killedOn: Date): string {
  return `${monster.name} — ${epitaphLine(monster, killedOn)}`;
}
