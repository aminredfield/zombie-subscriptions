import { primaryType, type Monster } from '../../monsters/Monster.js';
import { formatMoney } from '../../utils/currency.js';
import type { ArtKind } from '../art/MonsterArt.js';
import { MonsterArt } from '../art/MonsterArt.js';
import { TypeBadge, type BadgeKind } from '../common/TypeBadge.js';
import { billingDay, daysUntil, formatCountdown } from '../../utils/date.js';
import { openDossier } from '../uiState.js';

/** Badges for a monster: its types, "Dormant" when the data gives none, "Tamed" once tamed. */
export function badgesFor(monster: Monster): BadgeKind[] {
  const badges: BadgeKind[] = [...monster.types];
  if (monster.state === 'tamed') badges.push('Tamed');
  if (badges.length === 0) badges.push('Dormant');
  return badges;
}

/** "billed on the 15th": tells apart two graves with the same name. */
function billedOn(monster: Monster): string {
  const last = monster.charge.transactions[monster.charge.transactions.length - 1];
  return last ? billingDay(monster.charge.interval, last.date) : '';
}

/**
 * One grave: a tombstone button that opens the dossier. Its accessible name is its own visible
 * text (name, annual cost, badges; the billing day for Doppelganger twins), so the label
 * always matches what is on screen. The monthly price is in the dossier.
 */
export function GraveRow({ monster, sleeping = false }: { monster: Monster; sleeping?: boolean }) {
  const { charge, state, types, trap } = monster;
  const art: ArtKind = state === 'killed' ? 'Dust' : (primaryType(types) ?? 'Dormant');
  const annual = formatMoney(charge.annualCost, charge.currency);

  return (
    <button
      type="button"
      id={`grave-${monster.id}`}
      class={`grave grave--${state}${sleeping ? ' grave--sleeping' : ''}`}
      onClick={() => openDossier(monster.id)}
    >
      <span class="grave__crack" aria-hidden="true" />
      <MonsterArt kind={art} size={sleeping ? 64 : 96} class="grave__art" />
      <span class="grave__name">{monster.name}</span>{' '}
      {/* Calm card: the billing day only where it tells twins apart; a trap's countdown is its whole story. */}
      {(trap || types.includes('Doppelganger')) && (
        <>
          <span class="grave__billing">
            {trap ? formatCountdown(daysUntil(trap.trialEndDate, new Date())) : billedOn(monster)}
          </span>{' '}
        </>
      )}
      <span class="grave__annual">
        {state === 'killed' ? `saved ${annual} / year` : trap ? `would cost ${annual} / year` : `eats ${annual} / year`}
      </span>{' '}
      <span class="grave__badges">
        {badgesFor(monster).map((kind) => (
          <TypeBadge key={kind} kind={kind} />
        ))}
      </span>
    </button>
  );
}
