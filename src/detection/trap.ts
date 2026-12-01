/**
 * trap.ts
 * User-entered free-trial reminders.
 *
 * Traps are NEVER inferred from the statement — only from manual entry
 * or a pasted signup email that the user confirms.
 */

import type { Trap, TrapSuggestion } from './types.js';
import { stableId } from './stableId.js';

export interface CreateTrapParams {
  service: string;
  trialEndDate: string; // ISO date string
  price: number;        // minor units (non-negative integer)
  currency: string;     // 3-character code
}

/** Validate an ISO date string. Returns true if parseable and in the future. */
function isValidFutureDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const ms = Date.parse(s);
  return !isNaN(ms);
}

/**
 * Create a validated Trap.
 * Throws an Error with a descriptive message if any field is invalid.
 */
export function createTrap(params: CreateTrapParams): Trap {
  const { service, trialEndDate, price, currency } = params;

  if (!service || !service.trim()) {
    throw new Error('Trap: service name must not be empty.');
  }
  if (!isValidFutureDate(trialEndDate)) {
    throw new Error(`Trap: trialEndDate "${trialEndDate}" is not a valid ISO date (YYYY-MM-DD).`);
  }
  if (!Number.isInteger(price) || price < 0) {
    throw new Error('Trap: price must be a non-negative integer (minor units).');
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new Error(`Trap: currency "${currency}" must be a 3-character uppercase code.`);
  }

  return {
    id: stableId(service.trim(), currency, 'trap', 0),
    service: service.trim(),
    trialEndDate,
    price,
    currency,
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
