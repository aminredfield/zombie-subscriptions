import { useEffect } from 'preact/hooks';
import { finishParsing } from '../../monsters/parseSession.js';
import { GraveArt } from '../art/GraveArt.js';
import { HoundArt } from '../art/HoundArt.js';
import { reducedMotion } from '../common/motion.js';
import { useFocusOnMount } from '../common/useFocusOnMount.js';
import './HoundAnimation.css';

/** The walk lasts this long (keep in step with .anim-walk in animations.css). */
export const WALK_MS = 2600;

const GRAVE_COUNT = 7;

/**
 * Parsing is near-instant, so the hound walks a row of graves for a short
 * minimum time. The walk is the progress indicator; there is no progress bar.
 * With reduced motion the hound is a static illustration and the walk ends at once.
 */
export function HoundAnimation() {
  const reduced = reducedMotion.value;
  const heading = useFocusOnMount<HTMLHeadingElement>();

  useEffect(() => {
    const timer = window.setTimeout(finishParsing, reduced ? 0 : WALK_MS);
    return () => window.clearTimeout(timer);
  }, [reduced]);

  const label = reduced
    ? 'A hound with a lantern standing among the graves'
    : 'A hound with a lantern walking along a row of graves';

  return (
    <section class="walk" aria-labelledby="walk-title">
      <h2 id="walk-title" ref={heading} tabIndex={-1}>
        The hound is walking the graves
      </h2>
      <p role="status" class="muted">
        Reading your statement. Each recurring charge will rise from its own grave.
      </p>

      <div class="walk__track" role="img" aria-label={label}>
        <div class="walk__graves">
          {Array.from({ length: GRAVE_COUNT }, (_, i) => (
            <GraveArt key={i} size={34} />
          ))}
        </div>
        <div class={`walk__hound${reduced ? '' : ' anim-walk'}`}>
          <div class={reduced ? '' : 'anim-bob'}>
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
