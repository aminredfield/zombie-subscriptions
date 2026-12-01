import { primaryType, type Monster } from '../../monsters/Monster.js';
import { formatMoney, formatPerPeriod } from '../../utils/currency.js';
import type { ArtKind } from '../art/MonsterArt.js';
import { MonsterArt } from '../art/MonsterArt.js';
import { TypeBadge, type BadgeKind } from '../common/TypeBadge.js';
import { openDossier } from '../uiState.js';

/** Badges for a monster: its types, "Dormant" when the data gives none, "Tamed" once tamed. */
export function badgesFor(monster: Monster): BadgeKind[] {
  const badges: BadgeKind[] = [...monster.types];
  if (monster.state === 'tamed') badges.push('Tamed');
  if (badges.length === 0) badges.push('Dormant');
  return badges;
}

/**
 * One grave: a tombstone button that opens the dossier. Its accessible name is its own visible
 * text (name, amount, annual cost, badges), so the label always matches what is on screen.
 */
export function GraveRow({ monster }: { monster: Monster }) {
  const { charge, state, types } = monster;
  const art: ArtKind = state === 'killed' ? 'Dust' : (primaryType(types) ?? 'Dormant');
  const annual = formatMoney(charge.annualCost, charge.currency);
  const rising = state === 'dormant' || state === 'zombie';

  return (
    <button
      type="button"
      id={`grave-${monster.id}`}
      class={`grave grave--${state}${rising ? ' anim-rise' : ''}`}
      onClick={() => openDossier(monster.id)}
    >
      <MonsterArt kind={art} size={72} class="grave__art" />
      <span class="grave__name">{charge.merchant}</span>{' '}
      <span class="grave__amount">{formatPerPeriod(charge.latestAmount, charge.currency, charge.interval)}</span>{' '}
      <span class="grave__annual">
        {state === 'killed' ? `saved ${annual} / year` : `eats ${annual} / year`}
      </span>{' '}
      <span class="grave__badges">
        {badgesFor(monster).map((kind) => (
          <TypeBadge key={kind} kind={kind} />
        ))}
      </span>
    </button>
  );
}
