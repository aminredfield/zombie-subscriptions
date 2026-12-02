import { describe, it, expect, beforeEach } from 'vitest';
import { addTrap, clearTraps, trapAnnualCost, trapToCharge, traps } from './trapStore.js';
import { guessInterval, parseSignupEmail } from './parseSignupEmail.js';
import {
  EMPTY_TRAP_FORM,
  applyGuess,
  minorToPriceText,
  parsePriceToMinor,
  submitTrapForm,
  type TrapFormValues,
} from './trapForm.js';
import type { Trap } from '../detection/types.js';

const TODAY = new Date(2026, 2, 15, 9, 0);

const trap = (overrides: Partial<Trap> = {}): Trap => ({
  id: 't1',
  service: 'Vexa Play',
  trialEndDate: '2026-03-20',
  price: 999,
  currency: 'USD',
  interval: 'monthly',
  ...overrides,
});

describe('trap store', () => {
  beforeEach(() => {
    clearTraps();
  });

  it('starts empty and adds a trap', () => {
    expect(traps.value).toEqual([]);
    addTrap(trap());
    expect(traps.value).toHaveLength(1);
  });

  it('a trap with the same id replaces the old one', () => {
    addTrap(trap());
    addTrap(trap({ price: 1499 }));
    expect(traps.value).toHaveLength(1);
    expect(traps.value[0]?.price).toBe(1499);
  });

  it('clears', () => {
    addTrap(trap());
    clearTraps();
    expect(traps.value).toEqual([]);
  });

  it('annual cost is price × 12 for monthly and × 1 for yearly', () => {
    expect(trapAnnualCost(trap({ price: 999, interval: 'monthly' }))).toBe(11988);
    expect(trapAnnualCost(trap({ price: 4999, interval: 'yearly' }))).toBe(4999);
  });

  it('trapToCharge is a charge with no transactions and the trap annual cost', () => {
    const charge = trapToCharge(trap());
    expect(charge).toMatchObject({
      id: 't1',
      merchant: 'Vexa Play',
      interval: 'monthly',
      latestAmount: -999,
      currency: 'USD',
      annualCost: 11988,
      transactions: [],
      monsters: [],
    });
  });
});

describe('guessInterval', () => {
  it.each([
    ['then $9.99 per month', 'monthly'],
    ['$9.99/month after the trial', 'monthly'],
    ['billed monthly', 'monthly'],
    ['$99 per year', 'yearly'],
    ['$99/yr', 'yearly'],
    ['billed annually', 'yearly'],
    ['an annual plan', 'yearly'],
  ] as const)('%s → %s', (text, expected) => {
    expect(guessInterval(text)).toBe(expected);
  });

  it('is undefined when the email names neither or both', () => {
    expect(guessInterval('no price here')).toBeUndefined();
    expect(guessInterval('$9.99 per month or $99 per year')).toBeUndefined();
  });
});

describe('parseSignupEmail', () => {
  const email =
    'Welcome to Vexa Play. Your free trial ends 2026-03-20. After that you will be charged $9.99 per month.';

  it('suggests every field from a typical email', () => {
    const guess = parseSignupEmail(email);
    expect(guess).toMatchObject({
      service: 'Vexa Play',
      trialEndDate: '2026-03-20',
      price: 999,
      currency: 'USD',
      interval: 'monthly',
    });
    expect(guess.disclaimer).toMatch(/verify/i);
  });

  it('suggests nothing from unrelated text', () => {
    const guess = parseSignupEmail('Hello there, see you soon.');
    expect(guess.service).toBeUndefined();
    expect(guess.trialEndDate).toBeUndefined();
    expect(guess.price).toBeUndefined();
    expect(guess.interval).toBeUndefined();
  });
});

describe('parsePriceToMinor', () => {
  it.each([
    ['9.99', 999],
    ['9,99', 999],
    ['$9.99', 999],
    ['10', 1000],
    ['0', 0],
    ['0.5', 50],
    [' 12.30 ', 1230],
    ['1 299.00', 129900],
    ['1,299.50', 129950],
    ['1.299,50', 129950],
    ['$1,234.56', 123456],
    ['1.299,5', 129950],
    ['12,345,678.90', 1234567890],
    ['12.345.678,90', 1234567890],
  ])('%s → %i', (text, minor) => {
    expect(parsePriceToMinor(text)).toBe(minor);
  });

  it.each([
    '',
    'abc',
    '9.999',
    '10.999',
    '10,999',
    '-5',
    '-1,299.50',
    '9.9.9',
    '1,299,50',
    '1.299.50',
    '1,29.50',
    '1,2999.50',
    '1,299.505',
    '1,299.',
    '12a',
  ])('%s is not a price', (text) => {
    expect(parsePriceToMinor(text)).toBeNull();
  });

  it('minorToPriceText', () => {
    expect(minorToPriceText(999)).toBe('9.99');
    expect(minorToPriceText(1000)).toBe('10.00');
  });
});

describe('applyGuess', () => {
  it('fills only the fields the guess has', () => {
    const current: TrapFormValues = {
      ...EMPTY_TRAP_FORM,
      service: 'Typed by hand',
      currency: 'EUR',
    };
    const next = applyGuess(current, {
      trialEndDate: '2026-03-20',
      price: 999,
      disclaimer: 'x',
    });
    expect(next).toEqual({
      service: 'Typed by hand',
      trialEndDate: '2026-03-20',
      price: '9.99',
      currency: 'EUR',
      interval: 'monthly',
    });
  });

  it('takes the interval from the guess', () => {
    expect(applyGuess(EMPTY_TRAP_FORM, { interval: 'yearly', disclaimer: 'x' }).interval).toBe('yearly');
  });
});

describe('submitTrapForm', () => {
  const valid: TrapFormValues = {
    service: 'Vexa Play',
    trialEndDate: '2026-03-20',
    price: '9.99',
    currency: 'usd',
    interval: 'monthly',
  };

  it('creates the trap from valid values, upper-casing the currency', () => {
    const result = submitTrapForm(valid, TODAY);
    expect(result.errors).toEqual({});
    expect(result.trap).toMatchObject({
      service: 'Vexa Play',
      price: 999,
      currency: 'USD',
      interval: 'monthly',
    });
  });

  it('reports a past date on its field', () => {
    const result = submitTrapForm({ ...valid, trialEndDate: '2026-03-01' }, TODAY);
    expect(result.trap).toBeUndefined();
    expect(result.errors.trialEndDate).toMatch(/past/);
  });

  it('reports every bad field at once', () => {
    const result = submitTrapForm(
      {
        service: '',
        trialEndDate: '',
        price: 'free',
        currency: 'XX',
        interval: 'monthly',
      },
      TODAY,
    );
    expect(Object.keys(result.errors).sort()).toEqual(['currency', 'price', 'service', 'trialEndDate']);
  });

  it('a price that is not a price names the price field', () => {
    expect(submitTrapForm({ ...valid, price: 'abc' }, TODAY).errors.price).toMatch(/price/i);
  });

  it('keeps the yearly interval', () => {
    expect(submitTrapForm({ ...valid, interval: 'yearly' }, TODAY).trap?.interval).toBe('yearly');
  });
});
