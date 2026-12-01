import { useEffect, useState } from 'preact/hooks';
import { monsters } from '../../monsters/monsterStore.js';
import { MonsterArt } from '../art/MonsterArt.js';
import { MoundArt } from '../art/GraveArt.js';
import { reducedMotion } from '../common/motion.js';
import { useFocusOnMount } from '../common/useFocusOnMount.js';
import { startOver, trapDialogOpen } from '../uiState.js';
import { GraveRow } from './GraveRow.js';
import { Hud } from './Hud.js';
import { SkippedRows } from './SkippedRows.js';
import './Graveyard.css';

/** Pause between graves rising, in milliseconds. */
const REVEAL_MS = 140;

/**
 * Every recurring charge rises from its own grave, one after another (all at
 * once with reduced motion). Tamed monsters wait in their own pen; killed ones
 * are laid to rest.
 */
export function Graveyard() {
  const all = monsters.value;
  const total = all.length;
  const reduced = reducedMotion.value;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const [revealed, setRevealed] = useState(() => (reducedMotion.value ? total : 0));

  useEffect(() => {
    if (reduced) {
      if (revealed !== total) setRevealed(total);
      return;
    }
    if (revealed >= total) return;
    const timer = window.setTimeout(() => setRevealed((r) => r + 1), REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [reduced, revealed, total]);

  const risen = all.slice(0, revealed);
  const hunting = risen.filter((m) => m.state === 'dormant' || m.state === 'zombie');
  const tamed = risen.filter((m) => m.state === 'tamed');
  const laidToRest = risen.filter((m) => m.state === 'killed');
  const mounds = Math.max(0, total - revealed);

  return (
    <section class="graveyard" aria-labelledby="graveyard-title">
      <Hud />
      <h2 id="graveyard-title" ref={heading} tabIndex={-1}>
        The graveyard
      </h2>
      <SkippedRows />
      <div>
        <button type="button" id="add-trap-button" class="btn" onClick={() => (trapDialogOpen.value = true)}>
          Add a trap
        </button>
        <p class="muted trap-hint">Found a free trial that is about to turn into a paid plan? Add it by hand.</p>
      </div>

      {total === 0 ? (
        <div class="empty stack">
          <MonsterArt kind="Dormant" size={96} />
          <h3>No recurring charges found</h3>
          <p>
            We look for charges from the same merchant that repeat every week, month or year, at least
            twice. Try a statement that covers more months.
          </p>
          <button type="button" class="btn btn--primary" onClick={startOver}>
            Hunt another statement
          </button>
        </div>
      ) : (
        <>
          <p class="muted">
            {total === 1 ? '1 recurring charge' : `${total} recurring charges`} found. Open a grave to
            see its dossier.
          </p>
          <p class="sr-only" role="status">
            {revealed >= total ? 'All graves have risen.' : ''}
          </p>

          <ul class="grave-field" aria-label="Graves">
            {hunting.map((m) => (
              <li key={m.id}>
                <GraveRow monster={m} />
              </li>
            ))}
            {Array.from({ length: mounds }, (_, i) => (
              <li key={`mound-${i}`} class="grave-slot" aria-hidden="true">
                <MoundArt size={96} />
              </li>
            ))}
          </ul>

          {tamed.length > 0 && (
            <section class="pen" aria-labelledby="pen-title">
              <h3 id="pen-title">Tamed</h3>
              <p class="muted">You still use these. They are never counted as saved.</p>
              <ul class="grave-field">
                {tamed.map((m) => (
                  <li key={m.id}>
                    <GraveRow monster={m} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          {laidToRest.length > 0 && (
            <section class="pen" aria-labelledby="rest-title">
              <h3 id="rest-title">Laid to rest</h3>
              <ul class="grave-field">
                {laidToRest.map((m) => (
                  <li key={m.id}>
                    <GraveRow monster={m} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}
