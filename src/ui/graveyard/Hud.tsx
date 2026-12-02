import { openReport } from '../../monsters/parseSession.js';
import { getMonster, saved, undo, undoRecord } from '../../monsters/monsterStore.js';
import { formatSaved } from '../../monsters/savedCounter.js';
import { isPhone } from '../common/viewport.js';
import { killMomentActive } from '../killview/killMomentState.js';
import { startOver } from '../uiState.js';
import { MoreMenu, type MenuItem } from './MoreMenu.js';
import { Odometer } from './Odometer.js';
import './Hud.css';

/**
 * Status bar for the hunt: the Saved per year counter (announced politely when it
 * changes, and rolling like an odometer on screen), Undo for the last kill or
 * taming, and the way out. On a phone it is one row: the counter, End the hunt,
 * and a More menu with Undo and Start over.
 */
export function Hud() {
  const pending = undoRecord.value;
  const target = pending ? getMonster(pending.id) : undefined;
  const undoLabel = pending
    ? `Undo ${pending.kind === 'kill' ? 'kill' : 'taming'}${target ? ` of ${target.name}` : ''}`
    : '';
  const amount = formatSaved(saved.value);
  const phone = isPhone.value;
  const spotlight = killMomentActive.value;

  const more: MenuItem[] = [...(pending ? [{ label: undoLabel, onSelect: undo }] : []), { label: 'Start over', onSelect: startOver }];

  return (
    <div
      class={`hud${phone ? ' hud--phone' : ''}${spotlight ? ' hud--spotlight' : ''}`}
      role="region"
      aria-label="Hunt status"
    >
      <p class="sr-only" role="status" aria-live="polite" aria-atomic="true" data-testid="saved-counter">
        Saved per year: {amount}
      </p>
      <p class="hud__saved" aria-hidden="true" data-hud-counter>
        <span class="hud__label">Saved per year:</span>{' '}
        <strong class="hud__amount">
          {saved.value.length === 0 ? amount : <Odometer text={amount} late={spotlight} />}
        </strong>
      </p>
      <div class="hud__actions">
        {!phone && pending && (
          <button type="button" class="btn" onClick={undo}>
            {undoLabel}
          </button>
        )}
        <button type="button" class="btn btn--primary" onClick={openReport}>
          End the hunt
        </button>
        {phone ? (
          <MoreMenu items={more} />
        ) : (
          <button type="button" class="btn" onClick={startOver}>
            Start over
          </button>
        )}
      </div>
    </div>
  );
}
