import { signal } from '@preact/signals';
import { useEffect, useRef } from 'preact/hooks';

/**
 * True when the user asked for reduced motion. Drives the JS timers (walk
 * length, grave reveal, kill moment); CSS handles animations with the same media query.
 */
function mediaQuery(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia('(prefers-reduced-motion: reduce)');
}

const query = mediaQuery();
export const reducedMotion = signal<boolean>(query?.matches ?? false);
query?.addEventListener('change', (event) => {
  reducedMotion.value = event.matches;
});

/**
 * While `active`, the first pointerdown or keydown anywhere calls `onSkip`.
 * The listener never prevents the event, so the click or key still does its own
 * job: skipping never blocks input or focus.
 */
export function useSkip(active: boolean, onSkip: () => void): void {
  const skipRef = useRef(onSkip);
  skipRef.current = onSkip;
  useEffect(() => {
    if (!active) return;
    const skip = (): void => skipRef.current();
    const options = { capture: true, passive: true } as const;
    document.addEventListener('pointerdown', skip, options);
    document.addEventListener('keydown', skip, options);
    return () => {
      document.removeEventListener('pointerdown', skip, options);
      document.removeEventListener('keydown', skip, options);
    };
  }, [active]);
}
