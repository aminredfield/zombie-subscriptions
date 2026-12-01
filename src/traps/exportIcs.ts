/**
 * exportIcs.ts
 * An .ics reminder for a free trial, following RFC 5545:
 *  - CRLF line endings, including after the last line
 *  - VCALENDAR with VERSION and PRODID
 *  - one VEVENT with UID, DTSTAMP, all-day DTSTART;VALUE=DATE, SUMMARY and a VALARM
 *  - TEXT values escape backslash, semicolon, comma and newline
 *  - content lines fold at 75 octets (never inside a UTF-8 character)
 */

import type { Trap } from '../detection/types.js';
import { formatMoney } from '../utils/currency.js';
import { addDaysIso, formatDisplayDate } from '../utils/date.js';
import { slugify } from '../utils/slug.js';

/** The alarm goes off this many days before the trial ends. */
export const REMIND_DAYS_BEFORE = 2;

const CRLF = '\r\n';
const MAX_OCTETS = 75;
const encoder = new TextEncoder();

/** Escape a TEXT value (RFC 5545 section 3.3.11). */
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/**
 * Fold one content line: no physical line is longer than 75 octets, and each
 * continuation starts with one space (which counts toward its 75).
 */
export function foldLine(line: string): string {
  if (encoder.encode(line).length <= MAX_OCTETS) return line;

  const physical: string[] = [];
  let current = '';
  let octets = 0;
  let limit = MAX_OCTETS;
  for (const character of line) {
    const size = encoder.encode(character).length;
    if (octets + size > limit) {
      physical.push(current);
      current = '';
      octets = 0;
      limit = MAX_OCTETS - 1; // room for the leading space
    }
    current += character;
    octets += size;
  }
  physical.push(current);
  return physical.join(`${CRLF} `);
}

/** "2026-03-20" → "20260320". */
const dateValue = (iso: string): string => iso.replace(/-/g, '');

/** A UTC timestamp: "20260315T100000Z". */
function utcStamp(now: Date): string {
  return now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
}

/** The name of the downloaded file. */
export function icsFilename(trap: Trap): string {
  return `cancel-reminder-${slugify(trap.service)}.ics`;
}

/**
 * Build the reminder for a trap. The event sits on the trial end date and its
 * alarm fires REMIND_DAYS_BEFORE days earlier.
 */
export function buildTrapIcs(trap: Trap, now: Date = new Date()): string {
  const price = `${formatMoney(trap.price, trap.currency)} / ${trap.interval === 'yearly' ? 'year' : 'month'}`;
  const ends = formatDisplayDate(trap.trialEndDate);
  const summary = `Cancel ${trap.service} before the trial ends`;
  const description = `Your free trial of ${trap.service} ends on ${ends}. After that it costs ${price}. Cancel before then if you do not want to be charged.`;
  const alarm = `Your free trial of ${trap.service} ends in ${REMIND_DAYS_BEFORE} days (${ends}). Cancel it now if you do not want to pay ${price}.`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Zombie Subscriptions//Kill Kit//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${trap.id}@zombie-subscriptions.example`,
    `DTSTAMP:${utcStamp(now)}`,
    `DTSTART;VALUE=DATE:${dateValue(trap.trialEndDate)}`,
    `DTEND;VALUE=DATE:${dateValue(addDaysIso(trap.trialEndDate, 1))}`,
    `SUMMARY:${escapeText(summary)}`,
    `DESCRIPTION:${escapeText(description)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeText(alarm)}`,
    `TRIGGER:-P${REMIND_DAYS_BEFORE}D`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.map(foldLine).join(CRLF) + CRLF;
}
