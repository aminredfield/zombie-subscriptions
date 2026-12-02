import { useEffect, useState } from 'preact/hooks';
import { reducedMotion } from '../common/motion.js';

/** How far a count-up has gone: 0 → 1 over `ms`, eased out. Exactly 1 at the end. */
export function countUpProgress(elapsed: number, ms: number): number {
  if (ms <= 0 || elapsed >= ms) return 1;
  if (elapsed <= 0) return 0;
  const t = elapsed / ms;
  return 1 - (1 - t) ** 3;
}

/** A whole-number value that counts up from 0 to `target`. Instant with reduced motion. */
export function countUpValue(target: number, progress: number): number {
  return progress >= 1 ? target : Math.round(target * progress);
}

/**
 * Progress of a count-up that starts when the component mounts. With reduced
 * motion (or no requestAnimationFrame) it is 1 straight away.
 */
export function useCountUp(ms = 1200): number {
  const instant = reducedMotion.value || typeof window.requestAnimationFrame !== 'function';
  const [progress, setProgress] = useState(instant ? 1 : 0);
  useEffect(() => {
    if (instant) {
      setProgress(1);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number): void => {
      const p = countUpProgress(now - start, ms);
      setProgress(p);
      if (p < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [instant, ms]);
  return progress;
}
