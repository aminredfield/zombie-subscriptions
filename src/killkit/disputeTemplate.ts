/**
 * disputeTemplate.ts
 * A message for charges taken after the subscription was cancelled. Plain text.
 * It asks for a review. It cites no law and promises nothing about the result.
 */

import { formatLongDate } from '../utils/date.js';
import { cardLine, signOff } from './letterTemplate.js';
import type { LetterInput } from './types.js';

export function buildDisputeLetter(input: Omit<LetterInput, 'priceRise'>): string {
  const service = input.serviceName.trim() === '' ? '[Service name]' : input.serviceName.trim();
  const lines: string[] = [
    formatLongDate(input.today),
    '',
    `To: ${service} customer support`,
    'Subject: Charges taken after I cancelled',
    '',
    'Hello,',
    '',
    `I cancelled my subscription to ${service} on [date you cancelled]. I was charged again after that date:`,
    '',
    '[date and amount of each charge taken after you cancelled]',
  ];

  const card = cardLine(input.last4);
  if (card) lines.push('', card);

  lines.push(
    '',
    'Please review these charges. If they were taken after my cancellation, please refund them and confirm that in writing. If you do not agree, please tell me why.',
    '',
    'I am keeping a copy of this message and of my cancellation confirmation.',
    '',
    'Thank you,',
    signOff(input.userName),
  );
  return lines.join('\n');
}
