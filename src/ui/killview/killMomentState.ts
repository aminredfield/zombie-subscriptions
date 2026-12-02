import { signal } from '@preact/signals';

/**
 * True while the kill moment plays. The HUD lifts above the dialog backdrop
 * (without taking clicks) and delays its odometer roll so the coins land first.
 * Decoration only: the kill and the counter have already happened.
 */
export const killMomentActive = signal<boolean>(false);

/** The longest the kill moment may run (design rule: at most 1.6 s). */
export const KILL_MOMENT_MS = 1600;
