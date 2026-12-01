import { describe, it, expect } from 'vitest';
import { createTrap, extractTrialFromEmail, TrapValidationError, type CreateTrapParams } from './trap.js';

/** 15 March 2026, local time. */
const TODAY = new Date(2026, 2, 15, 10, 0);

function params(overrides: Partial<CreateTrapParams> = {}): CreateTrapParams {
  return {
    service: 'Haunt Stream',
    trialEndDate: '2026-03-20',
    price: 999,
    currency: 'USD',
    interval: 'monthly',
    today: TODAY,
    ...overrides,
  };
}

function fieldOf(overrides: Partial<CreateTrapParams>): string | undefined {
  try {
    createTrap(params(overrides));
  } catch (error) {
    return error instanceof TrapValidationError ? error.field : 'other';
  }
  return undefined;
}

describe('createTrap', () => {
  it('creates a valid trap with its interval', () => {
    const trap = createTrap(params());
    expect(trap).toMatchObject({
      service: 'Haunt Stream',
      trialEndDate: '2026-03-20',
      price: 999,
      currency: 'USD',
      interval: 'monthly',
    });
    expect(trap.id).toBeTruthy();
  });

  it('accepts a yearly trap', () => {
    expect(createTrap(params({ interval: 'yearly' })).interval).toBe('yearly');
  });

  it('trims the service name', () => {
    expect(createTrap(params({ service: '  Haunt Stream  ' })).service).toBe('Haunt Stream');
  });

  it('accepts a free price of 0', () => {
    expect(createTrap(params({ price: 0 })).price).toBe(0);
  });

  describe('trial end date', () => {
    it('rejects a date in the past', () => {
      expect(fieldOf({ trialEndDate: '2026-03-14' })).toBe('trialEndDate');
      expect(() => createTrap(params({ trialEndDate: '2020-01-01' }))).toThrow(/already in the past/);
    });

    it('accepts today and tomorrow', () => {
      expect(createTrap(params({ trialEndDate: '2026-03-15' })).trialEndDate).toBe('2026-03-15');
      expect(createTrap(params({ trialEndDate: '2026-03-16' })).trialEndDate).toBe('2026-03-16');
    });

    it('judges "today" by the local calendar day, even late in the evening', () => {
      const lateEvening = new Date(2026, 2, 15, 23, 59);
      expect(createTrap(params({ today: lateEvening, trialEndDate: '2026-03-15' })).trialEndDate).toBe('2026-03-15');
      expect(fieldOf({ today: lateEvening, trialEndDate: '2026-03-14' })).toBe('trialEndDate');
    });

    it('rejects a date that does not exist', () => {
      expect(fieldOf({ trialEndDate: '2026-02-30' })).toBe('trialEndDate');
      expect(() => createTrap(params({ trialEndDate: '2026-02-30' }))).toThrow(/does not exist/);
    });

    it('rejects text that is not a date', () => {
      expect(fieldOf({ trialEndDate: 'not-a-date' })).toBe('trialEndDate');
      expect(fieldOf({ trialEndDate: '' })).toBe('trialEndDate');
      expect(fieldOf({ trialEndDate: '20/03/2026' })).toBe('trialEndDate');
    });
  });

  describe('other fields name themselves in the error', () => {
    it('service', () => expect(fieldOf({ service: '   ' })).toBe('service'));
    it('price (negative)', () => expect(fieldOf({ price: -1 })).toBe('price'));
    it('price (fraction)', () => expect(fieldOf({ price: 9.99 })).toBe('price'));
    it('currency', () => expect(fieldOf({ currency: 'US' })).toBe('currency'));
    it('currency (lower case)', () => expect(fieldOf({ currency: 'usd' })).toBe('currency'));
    it('interval', () => {
      expect(fieldOf({ interval: 'weekly' as never })).toBe('interval');
    });
  });

  it('same params give the same id', () => {
    expect(createTrap(params()).id).toBe(createTrap(params()).id);
  });

  it('different end dates give different ids for the same service', () => {
    expect(createTrap(params()).id).not.toBe(createTrap(params({ trialEndDate: '2026-03-21' })).id);
  });
});

describe('extractTrialFromEmail', () => {
  it('returns a disclaimer', () => {
    const r = extractTrialFromEmail('Welcome to Haunt Stream. Your trial ends January 15, 2027. After that, $9.99/month.');
    expect(r.disclaimer.length).toBeGreaterThan(10);
  });

  it('extracts price from a $ symbol', () => {
    const r = extractTrialFromEmail('After your trial, you will be charged $9.99 per month.');
    expect(r.price).toBe(999);
    expect(r.currency).toBe('USD');
  });

  it('extracts an ISO date', () => {
    expect(extractTrialFromEmail('Your trial expires 2027-03-15.').trialEndDate).toBe('2027-03-15');
  });

  it('returns an empty suggestion for empty input', () => {
    const r = extractTrialFromEmail('');
    expect(r.price).toBeUndefined();
    expect(r.trialEndDate).toBeUndefined();
    expect(r.disclaimer).toBeTruthy();
  });
});
