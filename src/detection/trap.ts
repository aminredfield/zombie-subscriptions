/**
 * trap.ts
 * User-entered free-trial reminders.
 *
 * Traps are NEVER inferred from the statement. They come from manual entry or
 * from a pasted signup email whose suggestions the user confirms.
 */

import type { Trap, TrapSuggestion } from './types.js';
import { stableId } from './stableId.js';
import { isRealDate, todayIso } from '../utils/date.js';

export type TrapInterval = 'monthly' | 'yearly';

export type TrapField = 'service' | 'trialEndDate' | 'price' | 'currency' | 'interval';

/** A validation failure that names the form field it belongs to. */
export class TrapValidationError extends Error {
  readonly field: TrapField;

  constructor(field: TrapField, message: string) {
    super(message);
    this.name = 'TrapValidationError';
    this.field = field;
  }
}

export interface CreateTrapParams {
  service: string;
  /** ISO date "YYYY-MM-DD" on which the trial ends and billing starts. */
  trialEndDate: string;
  /** Minor units charged each period after the trial (non-negative integer). */
  price: number;
  /** 3-letter uppercase code. */
  currency: string;
  /** How often it charges after the trial. */
  interval: TrapInterval;
  /** The current time. Defaults to now; tests pass a fixed value. */
  today?: Date;
}

/**
 * Create a validated Trap. Throws TrapValidationError (with the field) when
 * anything is wrong. A trial end date that already passed is rejected; today is fine.
 */
export function createTrap(params: CreateTrapParams): Trap {
  const { trialEndDate, price, currency, interval } = params;
  const service = params.service.trim();
  const today = todayIso(params.today ?? new Date());

  if (service === '') {
    throw new TrapValidationError('service', 'Enter the service name.');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trialEndDate)) {
    throw new TrapValidationError('trialEndDate', 'Enter the date the trial ends.');
  }
  if (!isRealDate(trialEndDate)) {
    throw new TrapValidationError('trialEndDate', 'That date does not exist.');
  }
  if (trialEndDate < today) {
    throw new TrapValidationError('trialEndDate', 'That date is already in the past.');
  }
  if (!Number.isInteger(price) || price < 0) {
    throw new TrapValidationError('price', 'Enter a price of 0 or more.');
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new TrapValidationError('currency', 'Use a 3-letter currency code, like USD.');
  }
  if (interval !== 'monthly' && interval !== 'yearly') {
    throw new TrapValidationError('interval', 'Choose monthly or yearly.');
  }

  return {
    id: stableId(`${service}|${trialEndDate}`, currency, interval, 0),
    service,
    trialEndDate,
    price,
    currency,
    interval,
  };
}
/**
 * Analyse a pasted signup email string and suggest Trap fields.
 * Returns partial suggestions — the user MUST verify every field.
 * Never asserts a trial end date from the statement.
 */
export function extractTrialFromEmail(text: string): TrapSuggestion {
  const disclaimer =
    'These values were extracted automatically and may be incorrect. Please verify before saving.';

  if (!text || !text.trim()) {
    return { disclaimer };
  }

  // Try to find a service name from common email patterns
  let service: string | undefined;
  const serviceMatch =
    /(?:welcome to|thanks for signing up (?:for|to)|your (?:free )?trial of)\s+([A-Za-z0-9 &+'-]{2,40})/i.exec(
      text,
    );
  if (serviceMatch) {
    service = serviceMatch[1]?.trim();
  }

  // Try to find a trial end date
  let trialEndDate: string | undefined;
  // Match "January 15, 2026" or "15 January 2026" or "2026-01-15"
  const isoMatch = /\b(\d{4}-\d{2}-\d{2})\b/.exec(text);
  const longMatch =
    /\b(\d{1,2})\s+(January|February|March|April|May|June|July|August|September|October|November|December),?\s+(\d{4})\b/i.exec(
      text,
    );
  const longMatchMD =
    /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})\b/i.exec(
      text,
    );

  const MONTHS: Record<string, string> = {
    january: '01', february: '02', march: '03', april: '04',
    may: '05', june: '06', july: '07', august: '08',
    september: '09', october: '10', november: '11', december: '12',
  };

  if (isoMatch) {
    trialEndDate = isoMatch[1];
  } else if (longMatch) {
    const mo = MONTHS[longMatch[2].toLowerCase()] ?? '01';
    trialEndDate = `${longMatch[3]}-${mo}-${longMatch[1].padStart(2, '0')}`;
  } else if (longMatchMD) {
    const mo = MONTHS[longMatchMD[1].toLowerCase()] ?? '01';
    trialEndDate = `${longMatchMD[3]}-${mo}-${longMatchMD[2].padStart(2, '0')}`;
  }

  // Try to find a price: "$9.99" or "9,99 €"
  let price: number | undefined;
  let currency: string | undefined;
  const priceMatch = /(?:[$€£¥])\s*(\d+)[.,](\d{2})\b/.exec(text);
  const currencySymbolMap: Record<string, string> = {
    '$': 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY',
  };
  if (priceMatch) {
    const symbol = text[priceMatch.index];
    price = parseInt(priceMatch[1], 10) * 100 + parseInt(priceMatch[2], 10);
    currency = currencySymbolMap[symbol];
  }
  const isoCodeMatch = /\b([A-Z]{3})\s+(\d+)[.,](\d{2})\b/.exec(text);
  if (!price && isoCodeMatch) {
    price = parseInt(isoCodeMatch[2], 10) * 100 + parseInt(isoCodeMatch[3], 10);
    currency = isoCodeMatch[1];
  }

  return { service, trialEndDate, price, currency, disclaimer };
}
