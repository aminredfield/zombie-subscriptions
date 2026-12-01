import { describe, it, expect } from 'vitest';
import {
  addDaysIso,
  billingDay,
  daysUntil,
  formatCountdown,
  formatLongDate,
  isRealDate,
  ordinal,
  todayIso,
} from './date.js';
import { slugify } from './slug.js';

describe('ordinal', () => {
  it.each([
    [1, '1st'], [2, '2nd'], [3, '3rd'], [4, '4th'], [11, '11th'], [12, '12th'], [13, '13th'],
    [15, '15th'], [21, '21st'], [22, '22nd'], [23, '23rd'], [28, '28th'], [31, '31st'],
  ])('%i → %s', (n, expected) => {
    expect(ordinal(n)).toBe(expected);
  });
});

describe('billingDay', () => {
  it('monthly: the day of the month of the latest charge', () => {
    expect(billingDay('monthly', '2026-03-15')).toBe('billed on the 15th');
    expect(billingDay('monthly', '2026-03-28')).toBe('billed on the 28th');
    expect(billingDay('monthly', '2026-03-01')).toBe('billed on the 1st');
  });
  it('weekly: the weekday', () => {
    expect(billingDay('weekly', '2026-03-16')).toBe('billed on Mondays');
    expect(billingDay('weekly', '2026-03-22')).toBe('billed on Sundays');
  });
  it('yearly: month and day', () => {
    expect(billingDay('yearly', '2026-03-15')).toBe('billed on March 15');
  });
  it('is empty for a bad date', () => {
    expect(billingDay('monthly', 'soon')).toBe('');
  });
});

describe('countdown', () => {
  const now = new Date(2026, 2, 15, 23, 30); // 15 March 2026, late evening, local time

  it('todayIso uses the local calendar date', () => {
    expect(todayIso(now)).toBe('2026-03-15');
  });
  it('counts whole calendar days, not hours', () => {
    expect(daysUntil('2026-03-20', now)).toBe(5);
    expect(daysUntil('2026-03-16', now)).toBe(1);
    expect(daysUntil('2026-03-15', now)).toBe(0);
    expect(daysUntil('2026-03-13', now)).toBe(-2);
  });
  it('crosses month and leap-year boundaries', () => {
    expect(daysUntil('2028-03-01', new Date(2028, 1, 28))).toBe(2);
    expect(daysUntil('2027-03-01', new Date(2027, 1, 28))).toBe(1);
  });
  it('returns NaN for a bad date', () => {
    expect(daysUntil('later', now)).toBeNaN();
  });
  it('words the countdown', () => {
    expect(formatCountdown(5)).toBe('Converts to paid in 5 days');
    expect(formatCountdown(1)).toBe('Converts to paid in 1 day');
    expect(formatCountdown(0)).toBe('Converts to paid today');
    expect(formatCountdown(-1)).toBe('Converted to paid 1 day ago');
    expect(formatCountdown(-3)).toBe('Converted to paid 3 days ago');
    expect(formatCountdown(Number.NaN)).toBe('Trial end date unknown');
  });
});

describe('calendar arithmetic', () => {
  it('addDaysIso', () => {
    expect(addDaysIso('2026-03-31', 1)).toBe('2026-04-01');
    expect(addDaysIso('2026-03-01', -2)).toBe('2026-02-27');
    expect(addDaysIso('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('isRealDate', () => {
    expect(isRealDate('2026-02-28')).toBe(true);
    expect(isRealDate('2028-02-29')).toBe(true);
    expect(isRealDate('2026-02-29')).toBe(false);
    expect(isRealDate('2026-02-30')).toBe(false);
    expect(isRealDate('2026-13-01')).toBe(false);
    expect(isRealDate('26-01-01')).toBe(false);
  });
  it('formatLongDate', () => {
    expect(formatLongDate(new Date(2026, 2, 5))).toBe('March 5, 2026');
  });
});

describe('slugify', () => {
  it('makes a file-name-safe slug', () => {
    expect(slugify('Haunt & Stream')).toBe('haunt-stream');
    expect(slugify('  PMT 009182 ')).toBe('pmt-009182');
  });
  it('never returns an empty name', () => {
    expect(slugify('***')).toBe('service');
    expect(slugify('')).toBe('service');
  });
});
