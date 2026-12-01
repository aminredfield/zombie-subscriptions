import { describe, it, expect } from 'vitest';
import { formatMoney, formatPerPeriod, speakPerPeriod } from './currency.js';
import { formatDisplayDate, formatDateSpan } from './date.js';

describe('formatMoney', () => {
  it('formats USD with the dollar sign', () => {
    expect(formatMoney(1299, 'USD')).toBe('$12.99');
  });
  it('formats EUR with the euro sign', () => {
    expect(formatMoney(10188, 'EUR')).toBe('€101.88');
  });
  it('groups thousands', () => {
    expect(formatMoney(123456789, 'USD')).toBe('$1,234,567.89');
  });
  it('uses a plain number when the currency is empty', () => {
    expect(formatMoney(1299, '')).toBe('12.99');
  });
  it('does not throw on an invalid currency code', () => {
    expect(formatMoney(1299, 'NOPE')).toBe('12.99 NOPE');
    expect(formatMoney(1299, 'X')).toBe('12.99 X');
  });
  it('formats zero', () => {
    expect(formatMoney(0, 'USD')).toBe('$0.00');
  });
  it('keeps the sign of negative input', () => {
    expect(formatMoney(-1299, 'USD')).toBe('-$12.99');
  });
});

describe('formatPerPeriod', () => {
  it('shows the absolute amount per period', () => {
    expect(formatPerPeriod(-1299, 'USD', 'monthly')).toBe('$12.99 / month');
    expect(formatPerPeriod(-499, 'USD', 'weekly')).toBe('$4.99 / week');
    expect(formatPerPeriod(-4999, 'EUR', 'yearly')).toBe('€49.99 / year');
  });
  it('has a spoken form', () => {
    expect(speakPerPeriod(-1299, 'USD', 'monthly')).toBe('$12.99 a month');
  });
});

describe('formatDisplayDate', () => {
  it('formats an ISO date', () => {
    expect(formatDisplayDate('2026-01-15')).toBe('Jan 15, 2026');
  });
  it('does not shift the day across time zones', () => {
    expect(formatDisplayDate('2026-03-01')).toBe('Mar 1, 2026');
  });
  it('returns invalid input unchanged', () => {
    expect(formatDisplayDate('15/01/2026')).toBe('15/01/2026');
    expect(formatDisplayDate('2026-13-45')).toBe('2026-13-45');
  });
  it('formats a span', () => {
    expect(formatDateSpan('2026-01-03', '2026-10-03')).toBe('Jan 3, 2026 to Oct 3, 2026');
  });
});
