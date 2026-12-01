import { openReport } from '../../monsters/parseSession.js';
import { getMonster, saved, undo, undoRecord } from '../../monsters/monsterStore.js';
import { formatSaved } from '../../monsters/savedCounter.js';
import { startOver } from '../uiState.js';

/**
 * Status bar for the hunt: the Saved per year counter (announced politely when it
 * changes), Undo for the last kill or taming, and the way out.
 */
export function Hud() {
  const pending = undoRecord.value;
  const target = pending ? getMonster(pending.id) : undefined;
  const undoLabel = pending
    ? `Undo ${pending.kind === 'kill' ? 'kill' : 'taming'}${target ? ` of ${target.charge.merchant}` : ''}`
    : '';

  return (
    <div class="hud" role="region" aria-label="Hunt status">
      <p class="hud__saved" role="status" aria-live="polite" aria-atomic="true" data-testid="saved-counter">
        Saved per year: <strong>{formatSaved(saved.value)}</strong>
      </p>
      <div class="hud__actions">
        {pending && (
          <button type="button" class="btn" onClick={undo}>
            {undoLabel}
          </button>
        )}
        <button type="button" class="btn btn--primary" onClick={openReport}>
          End the hunt
        </button>
        <button type="button" class="btn" onClick={startOver}>
          Start over
        </button>
      </div>
    </div>
  );
}
