import { describe, it, expect } from 'vitest';
import { REMIND_DAYS_BEFORE, buildTrapIcs, escapeText, foldLine, icsFilename } from './exportIcs.js';
import type { Trap } from '../detection/types.js';

const NOW = new Date(Date.UTC(2026, 2, 15, 10, 30, 5));

const trap: Trap = {
  id: 'abc12345',
  service: 'Vexa Play',
  trialEndDate: '2026-03-20',
  price: 999,
  currency: 'USD',
  interval: 'monthly',
};

const bytes = (s: string): number => new TextEncoder().encode(s).length;

/** Unfold, then split into content lines. */
function contentLines(ics: string): string[] {
  return ics
    .replace(/\r\n /g, '')
    .split('\r\n')
    .filter((l) => l !== '');
}

describe('buildTrapIcs structure', () => {
  const ics = buildTrapIcs(trap, NOW);
  const lines = contentLines(ics);

  it('is a VCALENDAR with VERSION and PRODID', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines[lines.length - 1]).toBe('END:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines.some((l) => l.startsWith('PRODID:'))).toBe(true);
  });

  it('has exactly one VEVENT', () => {
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(lines.filter((l) => l === 'END:VEVENT')).toHaveLength(1);
  });

  it('the VEVENT has UID, DTSTAMP, all-day DTSTART, SUMMARY', () => {
    expect(lines).toContain('UID:abc12345@zombie-subscriptions.example');
    expect(lines).toContain('DTSTAMP:20260315T103005Z');
    expect(lines).toContain('DTSTART;VALUE=DATE:20260320');
    expect(lines.some((l) => l.startsWith('SUMMARY:Cancel Vexa Play before the trial ends'))).toBe(true);
  });

  it('DTEND is the next day (all-day events end exclusive)', () => {
    expect(lines).toContain('DTEND;VALUE=DATE:20260321');
  });

  it('DTEND rolls over a month end', () => {
    const l = contentLines(buildTrapIcs({ ...trap, trialEndDate: '2026-03-31' }, NOW));
    expect(l).toContain('DTSTART;VALUE=DATE:20260331');
    expect(l).toContain('DTEND;VALUE=DATE:20260401');
  });

  it('has a VALARM inside the VEVENT, 2 days before', () => {
    const start = lines.indexOf('BEGIN:VALARM');
    const end = lines.indexOf('END:VALARM');
    expect(start).toBeGreaterThan(lines.indexOf('BEGIN:VEVENT'));
    expect(end).toBeLessThan(lines.indexOf('END:VEVENT'));
    const alarm = lines.slice(start, end + 1);
    expect(alarm).toContain('ACTION:DISPLAY');
    expect(alarm).toContain('TRIGGER:-P2D');
    expect(alarm.some((l) => l.startsWith('DESCRIPTION:'))).toBe(true);
    expect(REMIND_DAYS_BEFORE).toBe(2);
  });

  it('the DTSTART is a DATE, never a date-time', () => {
    expect(lines.some((l) => /^DTSTART[^:]*:\d{8}T/.test(l))).toBe(false);
  });
});

describe('line endings', () => {
  const ics = buildTrapIcs(trap, NOW);

  it('every line ends with CRLF, including the last', () => {
    expect(ics.endsWith('\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  it('has no bare LF', () => {
    expect(/(?<!\r)\n/.test(ics)).toBe(false);
  });
});

describe('escapeText', () => {
  it('escapes commas, semicolons, backslashes and newlines', () => {
    expect(escapeText('a,b;c\\d')).toBe('a\\,b\\;c\\\\d');
    expect(escapeText('one\ntwo\r\nthree\rfour')).toBe('one\\ntwo\\nthree\\nfour');
  });
  it('escapes the backslash first so escapes are not doubled', () => {
    expect(escapeText('\\,')).toBe('\\\\\\,');
  });
  it('leaves plain text alone', () => {
    expect(escapeText('Vexa Play')).toBe('Vexa Play');
  });

  it('a service name with specials is escaped in SUMMARY and DESCRIPTION', () => {
    const ics = buildTrapIcs({ ...trap, service: 'Vexa; Play, Inc\nPlus' }, NOW);
    const lines = contentLines(ics);
    expect(lines.some((l) => l.startsWith('SUMMARY:Cancel Vexa\\; Play\\, Inc\\nPlus'))).toBe(true);
    expect(ics).not.toMatch(/SUMMARY:[^\r]*[^\\][;,]/);
  });

  it('the description mentions the price with its comma escaped', () => {
    const lines = contentLines(buildTrapIcs({ ...trap, price: 123456 }, NOW));
    const description = lines.find((l) => l.startsWith('DESCRIPTION:Your free trial of')) ?? '';
    expect(description).toContain('$1\\,234.56 / month');
  });
});

describe('foldLine', () => {
  it('leaves a short line alone', () => {
    expect(foldLine('SUMMARY:short')).toBe('SUMMARY:short');
  });

  it('leaves a line of exactly 75 octets alone', () => {
    const line = 'X'.repeat(75);
    expect(foldLine(line)).toBe(line);
  });

  it('folds a line of 76 octets', () => {
    const folded = foldLine('X'.repeat(76));
    expect(folded).toBe(`${'X'.repeat(75)}\r\n X`);
  });

  it('no physical line exceeds 75 octets and unfolding restores the original', () => {
    const line = `DESCRIPTION:${'word '.repeat(80)}`;
    const folded = foldLine(line);
    for (const physical of folded.split('\r\n')) expect(bytes(physical)).toBeLessThanOrEqual(75);
    expect(
      folded
        .split('\r\n')
        .slice(1)
        .every((p) => p.startsWith(' ')),
    ).toBe(true);
    expect(folded.replace(/\r\n /g, '')).toBe(line);
  });

  it('counts octets, not characters, and never splits a multi-byte character', () => {
    const line = `SUMMARY:${'é'.repeat(60)}😀${'日本'.repeat(20)}`; // é = 2 octets, 😀 = 4, 日 = 3
    const folded = foldLine(line);
    for (const physical of folded.split('\r\n')) expect(bytes(physical)).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(line);
    expect(folded).not.toContain('\uFFFD');
  });

  it('a long real event folds every line it needs to', () => {
    const ics = buildTrapIcs({ ...trap, service: 'A very long service name '.repeat(6) }, NOW);
    for (const physical of ics.split('\r\n')) expect(bytes(physical)).toBeLessThanOrEqual(75);
  });
});

describe('icsFilename', () => {
  it('is a slug of the service', () => {
    expect(icsFilename(trap)).toBe('cancel-reminder-vexa-play.ics');
  });
});

describe('yearly trap', () => {
  it('says "year" in the description', () => {
    const lines = contentLines(buildTrapIcs({ ...trap, interval: 'yearly' }, NOW));
    expect(lines.find((l) => l.startsWith('DESCRIPTION:Your free trial of'))).toContain('/ year');
  });
});
