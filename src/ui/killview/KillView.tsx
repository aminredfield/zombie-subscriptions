import { useEffect, useState } from 'preact/hooks';
import { kill, undo, undoRecord } from '../../monsters/monsterStore.js';
import { WEAPON_NAME, primaryType, weaponFor, type Monster, type Weapon } from '../../monsters/Monster.js';
import { formatMoney } from '../../utils/currency.js';
import { MonsterArt } from '../art/MonsterArt.js';
import { WeaponArt } from '../art/WeaponArt.js';
import { reducedMotion } from '../common/motion.js';
import { useFocusOnMount } from '../common/useFocusOnMount.js';
import { KillKitSlot } from './KillKitSlot.js';
import { KillMoment } from './KillMoment.js';
import { killMomentActive } from './killMomentState.js';
import './KillView.css';

const WEAPON_LINE: Record<Weapon, string> = {
  stake: 'A stake ends a Vampire that keeps drinking a little more each time.',
  salt: 'Salt drives off a Ghost that hides behind a name nobody can read.',
  mirror: 'A mirror shows a Doppelganger that it has a twin, so one of them has to go.',
  key: 'The key locks a Trap before a free trial turns into a paid plan.',
  silver: 'Silver finishes a Zombie: something you pay for and no longer use.',
};

export interface KillViewProps {
  monster: Monster;
  onBack: () => void;
  onClose: () => void;
}

/** The weapon, the kill kit, and "I cancelled it" (then the dust). */
export function KillView({ monster, onBack, onClose }: KillViewProps) {
  return monster.state === 'killed' ? (
    <DustView monster={monster} onClose={onClose} />
  ) : (
    <ArmedView monster={monster} onBack={onBack} />
  );
}

function ArmedView({ monster, onBack }: { monster: Monster; onBack: () => void }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const weapon = weaponFor(monster.types);
  const annual = formatMoney(monster.charge.annualCost, monster.charge.currency);

  function cancelled(): void {
    // Flag the moment first, so the HUD delays its roll in the same render as the new amount.
    if (!reducedMotion.value) killMomentActive.value = true;
    kill(monster.id);
  }

  return (
    <div class="kill stack">
      <h2 id="kill-title" ref={heading} tabIndex={-1}>
        Kill {monster.name}
      </h2>
      <div class="kill__weapon">
        <WeaponArt weapon={weapon} size={112} class="anim-weapon-in" />
        <div class="stack">
          <p>
            Your weapon: <strong>{WEAPON_NAME[weapon]}</strong>
          </p>
          <p class="muted">{WEAPON_LINE[weapon]}</p>
        </div>
      </div>
      <p>
        Cancel it with the service first. Press the button only when it is done, and{' '}
        <strong>{annual} a year</strong> moves to your Saved counter.
      </p>
      <KillKitSlot monster={monster} />
      {/* Always visible while the kit scrolls: the main action and what it saves. */}
      <div class="kill__footer">
        <p class="kill__saves">
          Saves <strong>{annual}</strong> a year
        </p>
        <div class="dialog-actions">
          <button type="button" class="btn btn--primary" onClick={cancelled}>
            I cancelled it
          </button>
          <button type="button" class="btn" onClick={onBack}>
            Back to the dossier
          </button>
        </div>
      </div>
    </div>
  );
}

function DustView({ monster, onClose }: { monster: Monster; onClose: () => void }) {
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const pending = undoRecord.value;
  const canUndo = pending?.id === monster.id && pending.kind === 'kill';
  const annual = formatMoney(monster.charge.annualCost, monster.charge.currency);
  // The moment plays only right after "I cancelled it" with motion allowed.
  const [playing, setPlaying] = useState(() => killMomentActive.value && !reducedMotion.value);

  useEffect(
    () => () => {
      killMomentActive.value = false;
    },
    [],
  );

  function done(): void {
    setPlaying(false);
    killMomentActive.value = false;
  }

  return (
    <div class="kill kill--dust stack">
      <h2 id="kill-title" ref={heading} tabIndex={-1}>
        {monster.name} is dust
      </h2>
      <div class="kill__stage">
        <MonsterArt
          kind="Dust"
          size={120}
          title="A pile of dust where the monster stood"
          class={playing ? 'kill__dust-pile--settling' : undefined}
        />
        {playing && (
          <KillMoment weapon={weaponFor(monster.types)} monster={primaryType(monster.types) ?? 'Zombie'} onDone={done} />
        )}
      </div>
      <p class="kill__result" role="status">It crumbles to dust. {annual} a year is saved.</p>
      <div class="dialog-actions">
        {canUndo && (
          <button type="button" class="btn" onClick={undo}>
            Undo kill
          </button>
        )}
        <button type="button" class="btn btn--primary" onClick={onClose}>
          Back to the graveyard
        </button>
      </div>
    </div>
  );
}
