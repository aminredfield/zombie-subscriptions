import { useEffect, useRef } from 'preact/hooks';
import { tame, undo, undoRecord, zombify } from '../../monsters/monsterStore.js';
import { weaponFor, type Monster, type Weapon } from '../../monsters/Monster.js';
import { formatMoney } from '../../utils/currency.js';
import { CandleArt } from '../art/CandleArt.js';
import { dossierView } from '../uiState.js';

const WEAPON_PHRASE: Record<Weapon, string> = {
  stake: 'the wooden stake',
  salt: 'salt',
  mirror: 'the mirror',
  silver: 'silver',
  key: 'the key',
};

interface Wording {
  question: string;
  yes: string;
  no: string;
  hint: string;
  zombie: string;
  /** Takes back a "No" answer. */
  undoNo: string;
}

function wordingFor(monster: Monster): Wording {
  if (monster.types.includes('Trap')) {
    return {
      question: 'Will you keep it after the trial?',
      yes: "Yes, I'll keep it",
      no: "No, I won't keep it",
      hint: 'Only you know. If you will not keep it, cancel before the trial ends.',
      zombie: 'You will not keep it. Cancel it before the trial ends, then kill it.',
      undoNo: "Actually, I'll keep it",
    };
  }
  if (monster.types.includes('Ghost')) {
    return {
      question: 'Do you recognise this charge?',
      yes: 'Yes, I know it and still use it',
      no: "No, I don't recognise it",
      hint: 'Only you know. A statement cannot say who is behind a charge like this.',
      zombie: 'You do not recognise it. Find out who it is, cancel it, then kill it.',
      undoNo: 'Actually, I know this charge',
    };
  }
  return {
    question: 'Do you still use it?',
    yes: 'Yes, I still use it',
    no: "No, I don't use it",
    hint: "Only you know. A statement can't tell.",
    zombie: 'You can kill it once you have cancelled it.',
    undoNo: 'Actually, I still use it',
  };
}

const STATE_HEADING: Record<Exclude<Monster['state'], 'dormant'>, string> = {
  tamed: 'Tamed',
  zombie: 'It is a Zombie now',
  killed: 'Laid to rest',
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
  const words = wordingFor(monster);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const previous = useRef(state);

  // After an answer the buttons change; move focus so keyboard and screen reader users keep their place.
  useEffect(() => {
    if (previous.current === state) return;
    previous.current = state;
    headingRef.current?.focus();
  }, [state]);

  return (
    <section class="interrogation" aria-labelledby="interrogation-title">
      <CandleArt />
      <h3 id="interrogation-title" ref={headingRef} tabIndex={-1}>
        {state === 'dormant' ? words.question : STATE_HEADING[state]}
      </h3>

      {state === 'dormant' && (
        <>
          <p class="muted">{words.hint}</p>
          <div class="dialog-actions">
            <button type="button" class="btn btn--primary" onClick={() => tame(id)}>
              {words.yes}
            </button>
            <button type="button" class="btn" onClick={() => zombify(id)}>
              {words.no}
            </button>
          </div>
        </>
      )}

      {state === 'tamed' && (
        <>
          <p role="status">Tamed. It moves to the Tamed pen and is never counted as saved.</p>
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
          <p role="status">{words.zombie}</p>
          <div class="dialog-actions">
            <button type="button" class="btn btn--danger" onClick={() => (dossierView.value = 'kill')}>
              Kill it with {WEAPON_PHRASE[weapon]}
            </button>
            <button type="button" class="btn" onClick={() => tame(id)}>
              {words.undoNo}
            </button>
          </div>
        </>
      )}

      {state === 'killed' && (
        <>
          <p role="status">Laid to rest. It no longer eats {annual} a year.</p>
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
