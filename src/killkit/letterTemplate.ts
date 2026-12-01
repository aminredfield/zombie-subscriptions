/**
 * letterTemplate.ts
 * The cancellation letter, as plain text. Anything the user has not typed stays
 * a visible [placeholder]. No law citations and no promises about the outcome.
 */

import { formatMoney } from '../utils/currency.js';
import { formatDisplayDate, formatLongDate } from '../utils/date.js';
import type { LetterInput, PriceRise } from './types.js';

export const NAME_PLACEHOLDER = '[Your name]';

export type Last4Result = { ok: true; value: string } | { ok: false; message: string };

/** Empty is fine (the field is optional). Otherwise exactly four digits. */
export function validateLast4(raw: string): Last4Result {
  const value = raw.trim();
  if (value === '') return { ok: true, value: '' };
  if (!/^\d{4}$/.test(value)) {
    return { ok: false, message: 'Enter exactly 4 digits, or leave it empty.' };
  }
  return { ok: true, value };
}

/** "The charges appear on my card ending in 1234." or nothing. */
export function cardLine(last4: string | undefined): string | null {
  return last4 && /^\d{4}$/.test(last4) ? `The charges appear on my card ending in ${last4}.` : null;
}

export function signOff(userName: string | undefined): string {
  const name = userName?.trim();
  return name ? name : NAME_PLACEHOLDER;
}

/** The price rise as a sentence. The figures are the statement's; nothing is said about consent. */
export function priceRiseLine(rise: PriceRise): string {
  const from = formatMoney(rise.from, rise.currency);
  const to = formatMoney(rise.to, rise.currency);
  return `I also noticed that the price went up from ${from} to ${to} (+${rise.percent.toFixed(1)}%) between ${formatDisplayDate(rise.startDate)} and ${formatDisplayDate(rise.endDate)}.`;
}

export function buildCancellationLetter(input: LetterInput): string {
  const service = input.serviceName.trim() === '' ? '[Service name]' : input.serviceName.trim();
  const lines: string[] = [
    formatLongDate(input.today),
    '',
    `To: ${service} customer support`,
    'Subject: Please cancel my subscription',
    '',
    'Hello,',
    '',
    `Please cancel my subscription to ${service} with immediate effect, and do not take any further payments.`,
  ];

  const card = cardLine(input.last4);
  if (card) lines.push(card);
  if (input.priceRise) lines.push('', priceRiseLine(input.priceRise));

  lines.push(
    '',
    'Please confirm the cancellation in writing, and tell me the date of my last payment.',
    '',
    'Thank you,',
    signOff(input.userName),
  );
  return lines.join('\n');
}
