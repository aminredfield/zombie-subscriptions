import { useEffect, useState } from 'preact/hooks';
import { monsters } from '../../monsters/monsterStore.js';
import { finishParsing } from '../../monsters/parseSession.js';
import { GraveArt } from '../art/GraveArt.js';
import { HoundArt } from '../art/HoundArt.js';
import { reducedMotion, useSkip } from '../common/motion.js';
import { useFocusOnMount } from '../common/useFocusOnMount.js';
import './HoundAnimation.css';

/** The walk lasts this long (keep in step with .anim-walk in animations.css). */
export const WALK_MS = 2600;
/** Graves on the strip when nothing recurring was found. */
const EMPTY_GRAVES = 5;

/** When the hound reaches the middle of grave `i` of `n` on an evenly spaced strip. */
export function passTime(i: number, n: number): number {
  return Math.round((WALK_MS * (i + 0.5)) / n);
}

/**
 * Parsing is near-instant, so the hound walks a row of graves for a short
 * minimum time. The walk is the progress indicator; there is no progress bar.
 * As the hound passes each grave its lantern lights it and the counter goes up.
 * Any click or key skips it. With reduced motion the hound is a static
 * illustration and the walk ends at once.
 */
export function HoundAnimation() {
  const reduced = reducedMotion.value;
  const heading = useFocusOnMount<HTMLHeadingElement>();
  const found = monsters.value.length;
  const graves = found > 0 ? found : EMPTY_GRAVES;
  const [passed, setPassed] = useState(reduced ? graves : 0);

  useEffect(() => {
    const timers = [window.setTimeout(finishParsing, reduced ? 0 : WALK_MS)];
    if (!reduced) {
      for (let i = 0; i < graves; i++) {
        timers.push(window.setTimeout(() => setPassed((p) => Math.max(p, i + 1)), passTime(i, graves)));
      }
    }
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [reduced, graves]);

  useSkip(!reduced, finishParsing);

  const label = reduced
    ? 'A hound with a lantern standing among the graves'
    : 'A hound with a lantern walking along a row of graves';
  const count = found > 0 ? `${Math.min(passed, found)} of ${found} found` : 'Nothing found yet';

  return (
    <section class="walk" aria-labelledby="walk-title">
      <h2 id="walk-title" ref={heading} tabIndex={-1}>
        The hound is walking the graves
      </h2>
      <p role="status" class="muted">
        Reading your statement. Each recurring charge will rise from its own grave.
      </p>
      <p class="walk__count" aria-live="off" data-testid="walk-count">
        {count}
      </p>
      <div class="walk__track" role="img" aria-label={label}>
        <div class="walk__graves">
          {Array.from({ length: graves }, (_, i) => (
            <div key={i} class={`walk__grave${i < passed ? ' walk__grave--lit' : ''}`}>
              <span class="walk__glow" />
              <GraveArt size={34} />
            </div>
          ))}
        </div>
        <div class="walk__ground" />
        <div class={`walk__lane${reduced ? '' : ' anim-walk'}`}>
          <div class={`walk__hound${reduced ? '' : ' anim-bob'}`}>
            <HoundArt size={112} />
          </div>
        </div>
      </div>
      <button type="button" class="btn" onClick={finishParsing}>
        Skip
      </button>
    </section>
  );
}
