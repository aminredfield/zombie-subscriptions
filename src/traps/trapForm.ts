/**
 * trapForm.ts
 * The "Add a trap" form: text values in, a validated Trap or field errors out.
 */

import { TrapValidationError, createTrap, type TrapField, type TrapInterval } from '../detection/trap.js';
import type { Trap } from '../detection/types.js';
import type { SignupGuess } from './parseSignupEmail.js';

export interface TrapFormValues {
  service: string;
  trialEndDate: string;
  /** Major units as typed: "9.99". */
  price: string;
  currency: string;
  interval: TrapInterval;
}

export const EMPTY_TRAP_FORM: TrapFormValues = {
  service: '',
  trialEndDate: '',
  price: '',
  currency: '',
  interval: 'monthly',
};

export type TrapFormErrors = Partial<Record<TrapField, string>>;

/**
 * "9.99", "9,99", "$9.99", "10" → minor units. Also a thousands separator with
 * the other mark as the decimal: "1,299.50" and "1.299,50" → 129950.
 * Null when it is not a price. "10.999" is refused: three digits after a single
 * mark could be a thousands group or a typo, and we do not guess.
 */
export function parsePriceToMinor(text: string): number | null {
  const cleaned = text
    .trim()
    .replace(/^[^\d-]+/, '')
    .replace(/\s+/g, '');
  const simple = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(cleaned);
  if (simple) return toMinor(simple[1] ?? '', simple[2]);
  // 1,299.50 / 1.299,50 / 12,345,678.90: groups of three, then the other mark and 1–2 decimals.
  const grouped = /^(\d{1,3})([.,])(\d{3}(?:\2\d{3})*)([.,])(\d{1,2})$/.exec(cleaned);
  if (grouped && grouped[2] !== grouped[4]) {
    const thousands = grouped[2] ?? '';
    return toMinor(`${grouped[1] ?? ''}${(grouped[3] ?? '').split(thousands).join('')}`, grouped[5]);
  }
  return null;
}

function toMinor(majorDigits: string, decimals: string | undefined): number {
  return Number(majorDigits) * 100 + Number((decimals ?? '').padEnd(2, '0'));
}

/** Minor units → "9.99". */
export function minorToPriceText(minor: number): string {
  return (minor / 100).toFixed(2);
}

/** Fill the form from a signup-email guess. Only fields the guess has are replaced. */
export function applyGuess(current: TrapFormValues, guess: SignupGuess): TrapFormValues {
  return {
    service: guess.service ?? current.service,
    trialEndDate: guess.trialEndDate ?? current.trialEndDate,
    price: guess.price !== undefined ? minorToPriceText(guess.price) : current.price,
    currency: guess.currency ?? current.currency,
    interval: guess.interval ?? current.interval,
  };
}

export interface SubmitResult {
  trap?: Trap;
  errors: TrapFormErrors;
}

/** Validate the form. Returns the trap, or one message per bad field (all at once). */
export function submitTrapForm(values: TrapFormValues, today: Date = new Date()): SubmitResult {
  const errors = collectErrors(values, today);
  const price = parsePriceToMinor(values.price);
  if (price === null) errors.price = 'Enter the price after the trial, like 9.99.';
  if (price === null || Object.keys(errors).length > 0) return { errors };

  try {
    const trap = createTrap({
      service: values.service,
      trialEndDate: values.trialEndDate,
      price,
      currency: values.currency.trim().toUpperCase(),
      interval: values.interval,
      today,
    });
    return { trap, errors: {} };
  } catch (error) {
    if (error instanceof TrapValidationError) return { errors: { [error.field]: error.message } };
    throw error;
  }
}
/** Every field error createTrap would report, one per field. */
function collectErrors(values: TrapFormValues, today: Date): TrapFormErrors {
  const errors: TrapFormErrors = {};
  const probes: Array<[TrapField, Partial<Parameters<typeof createTrap>[0]>]> = [
    ['service', { service: values.service }],
    ['trialEndDate', { trialEndDate: values.trialEndDate }],
    ['currency', { currency: values.currency.trim().toUpperCase() }],
  ];
  for (const [field, override] of probes) {
    try {
      createTrap({
        service: 'Probe',
        trialEndDate: '2999-01-01',
        price: 0,
        currency: 'USD',
        interval: 'monthly',
        today,
        ...override,
      });
    } catch (error) {
      if (error instanceof TrapValidationError) errors[field] = error.message;
    }
  }
  return errors;
}
