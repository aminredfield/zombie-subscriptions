/**
 * sampleEmail.ts
 * A SYNTHETIC signup email for the "Use a sample signup email" button, so a
 * judge can try the Trap path in one click. The brand is fictional and the
 * trial always ends 14 days from the user's local today.
 */
import { addDaysIso, todayIso } from '../utils/date.js';

export const SAMPLE_SERVICE = 'Hollowbell Radio';
export const SAMPLE_TRIAL_DAYS = 14;
export const SAMPLE_PRICE = '$7.99';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/** "2026-03-05" → "March 5, 2026". */
function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[(m ?? 1) - 1] ?? ''} ${d ?? 1}, ${y ?? ''}`;
}

/** The trial end date the sample email names, as "YYYY-MM-DD". */
export function sampleTrialEnd(now: Date): string {
  return addDaysIso(todayIso(now), SAMPLE_TRIAL_DAYS);
}

export function sampleSignupEmail(now: Date): string {
  return [
    'SYNTHETIC SAMPLE: a fictional brand and a made-up email.',
    '',
    `Welcome to ${SAMPLE_SERVICE}!`,
    `Your free trial ends on ${longDate(sampleTrialEnd(now))}.`,
    `After that you will be charged ${SAMPLE_PRICE} per month until you cancel.`,
  ].join('\n');
}
