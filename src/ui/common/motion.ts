import { signal } from '@preact/signals';

/**
 * True when the user asked for reduced motion. Drives the JS timers (walk
 * length, grave reveal); CSS handles animations with the same media query.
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
