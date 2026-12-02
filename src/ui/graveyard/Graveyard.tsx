import { useEffect, useState } from 'preact/hooks';
import type { Monster } from '../../monsters/Monster.js';
import { monsters } from '../../monsters/monsterStore.js';
import { beginSession } from '../../monsters/parseSession.js';
import { loadDemoStatement } from '../landing/demo.js';
import { MonsterArt } from '../art/MonsterArt.js';
import { MoundArt } from '../art/GraveArt.js';
import { reducedMotion, useSkip } from '../common/motion.js';
import { useFocusOnMount } from '../common/useFocusOnMount.js';
import { startOver, trapDialogOpen } from '../uiState.js';
import { GraveRow } from './GraveRow.js';
import { graveSummary, orderGraves } from './graveOrder.js';
import { Hud } from './Hud.js';
import { SkippedRows } from './SkippedRows.js';
import './Graveyard.css';

/** Pause between graves rising, in milliseconds. */
const REVEAL_MS = 140;
const DIRT_PARTICLES = 6;

/** A grave in its plot: the stone rises out of the soil, throwing a little dirt. */
function Plot({ monster, rising, sleeping = false }: { monster: Monster; rising: boolean; sleeping?: boolean }) {
  return (
    <li class={`grave-plot${rising ? ' anim-rise' : ''}${sleeping ? ' grave-plot--sleeping' : ''}`}>
      <GraveRow monster={monster} sleeping={sleeping} />
      {rising && (
        <span class="dirt" aria-hidden="true">
          {Array.from({ length: DIRT_PARTICLES }, (_, i) => (
            <span key={i} class="dirt__bit" />
          ))}
        </span>
      )}
    </li>
  );
}

function Mound() {
  return (
    <li class="grave-plot grave-slot" aria-hidden="true">
      <MoundArt size={96} />
    </li>
  );
}

/**
 * Every recurring charge rises from its own grave, one after another (all at
 * once with reduced motion, or as soon as the user clicks or presses a key).
 * Graves with a monster come first, then the sleeping regular subscriptions.
 * Tamed monsters wait in their own pen; killed ones are laid to rest.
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

  const revealing = !reduced && revealed < total;
  useSkip(revealing, () => setRevealed(total));

  const { hunting, sleeping, tamed, laidToRest } = orderGraves(all);
  // Graves rise in screen order: monsters first, then the sleeping ones.
  const shown = revealed;

  return (
    <section class="graveyard" aria-labelledby="graveyard-title">
      <Hud />
      <div class="graveyard__head">
        <h2 id="graveyard-title" ref={heading} tabIndex={-1}>
          The graveyard
        </h2>
        {total > 0 && (
          <button
            type="button"
            id="add-trap-button"
            class="btn btn--small"
            onClick={() => (trapDialogOpen.value = true)}
          >
            Add a trap
          </button>
        )}
      </div>
      {total > 0 && (
        <p class="graveyard__summary" data-testid="graveyard-summary">
          {graveSummary(all)}
        </p>
      )}
      <SkippedRows />
      {total === 0 ? (
        <div class="empty stack">
          <MonsterArt kind="Dormant" size={96} />
          <h3>No recurring charges found</h3>
          <p class="empty__lead">Nothing is feeding on your card.</p>
          <p class="muted">
            We look for charges from the same merchant, at the same price, that repeat every week, month or year.
            One-off and irregular purchases are never monsters.
          </p>
          <div class="empty__actions">
            <button
              type="button"
              id="add-trap-button"
              class="btn btn--primary"
              onClick={() => (trapDialogOpen.value = true)}
            >
              Add a trap
            </button>
            <button type="button" class="btn" onClick={() => beginSession(loadDemoStatement())}>
              Try the demo
            </button>
            <button type="button" class="btn" onClick={startOver}>
              Hunt another statement
            </button>
          </div>
        </div>
      ) : (
        <>
          <p class="sr-only" role="status">
            {revealed >= total ? 'All graves have risen.' : ''}
          </p>
          {hunting.length > 0 && (
            <ul class="grave-field" aria-label="Graves">
              {hunting.map((m, i) => (i < shown ? <Plot key={m.id} monster={m} rising /> : <Mound key={m.id} />))}
            </ul>
          )}
          {sleeping.length > 0 && (
            <section class="pen pen--sleeping" aria-labelledby="sleeping-title">
              <h3 id="sleeping-title">Sleeping (regular subscriptions)</h3>
              <ul class="grave-field grave-field--sleeping">
                {sleeping.map((m, i) =>
                  hunting.length + i < shown ? (
                    <Plot key={m.id} monster={m} rising sleeping />
                  ) : (
                    <Mound key={m.id} />
                  ),
                )}
              </ul>
            </section>
          )}
          {tamed.length > 0 && (
            <section class="pen" aria-labelledby="pen-title">
              <h3 id="pen-title">Tamed</h3>
              <p class="muted">You still use these. They are never counted as saved.</p>
              <ul class="grave-field">
                {tamed.map((m) => (
                  <Plot key={m.id} monster={m} rising={false} />
                ))}
              </ul>
            </section>
          )}
          {laidToRest.length > 0 && (
            <section class="pen" aria-labelledby="rest-title">
              <h3 id="rest-title">Laid to rest</h3>
              <ul class="grave-field">
                {laidToRest.map((m) => (
                  <Plot key={m.id} monster={m} rising={false} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}
