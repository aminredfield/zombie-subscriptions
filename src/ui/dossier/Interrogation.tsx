import { useEffect, useRef } from 'preact/hooks';
import { tame, undo, undoRecord, zombify } from '../../monsters/monsterStore.js';
import { weaponFor, type Monster, type Weapon } from '../../monsters/Monster.js';
import { formatMoney } from '../../utils/currency.js';
import { dossierView } from '../uiState.js';

const WEAPON_PHRASE: Record<Weapon, string> = {
  stake: 'the wooden stake',
  salt: 'salt',
  mirror: 'the mirror',
  silver: 'silver',
};

/**
 * "Do you still use it?" Yes tames the monster, No turns it into a Zombie and
 * reveals the Kill button. The statement cannot know, so only the user answers.
 */
export function Interrogation({ monster }: { monster: Monster }) {
  const { id, state, charge } = monster;
  const pending = undoRecord.value;
  const canUndo = pending?.id === id;
  const annual = formatMoney(charge.annualCost, charge.currency);
  const weapon = weaponFor(monster.types);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const previous = useRef(state);

  // After an answer the buttons change; move focus so keyboard and screen reader users keep their place.
  useEffect(() => {
    if (previous.current === state) return;
    previous.current = state;
    (statusRef.current ?? headingRef.current)?.focus();
  }, [state]);

  return (
    <section class="interrogation" aria-labelledby="interrogation-title">
      <h3 id="interrogation-title" ref={headingRef} tabIndex={-1}>
        Do you still use it?
      </h3>

      {state === 'dormant' && (
        <>
          <p class="muted">Only you know. A statement can't tell.</p>
          <div class="dialog-actions">
            <button type="button" class="btn btn--primary" onClick={() => tame(id)}>
              Yes, I still use it
            </button>
            <button type="button" class="btn" onClick={() => zombify(id)}>
              No, I don't use it
            </button>
          </div>
        </>
      )}

      {state === 'tamed' && (
        <>
          <p ref={statusRef} tabIndex={-1} role="status">
            Tamed. It moves to the Tamed pen and is never counted as saved.
          </p>
          <div class="dialog-actions">
            {canUndo && (
              <button type="button" class="btn" onClick={undo}>
                Undo taming
              </button>
            )}
            <button type="button" class="btn" onClick={() => zombify(id)}>
              Actually, I don't use it
            </button>
          </div>
        </>
      )}

      {state === 'zombie' && (
        <>
          <p ref={statusRef} tabIndex={-1} role="status">
            It is a Zombie now. You can kill it once you have cancelled it.
          </p>
          <div class="dialog-actions">
            <button type="button" class="btn btn--danger" onClick={() => (dossierView.value = 'kill')}>
              Kill it with {WEAPON_PHRASE[weapon]}
            </button>
            <button type="button" class="btn" onClick={() => tame(id)}>
              Actually, I still use it
            </button>
          </div>
        </>
      )}

      {state === 'killed' && (
        <>
          <p ref={statusRef} tabIndex={-1} role="status">
            Laid to rest. It no longer eats {annual} a year.
          </p>
          {canUndo && (
            <div class="dialog-actions">
              <button type="button" class="btn" onClick={undo}>
                Undo kill
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
