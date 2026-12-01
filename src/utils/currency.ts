/**
 * currency.ts
 * Money display. Amounts are integer minor units (cents); the parser divides
 * everything by 100, so `minor / 100` recovers the number on the statement.
 */

const LOCALE = 'en-US';

const plain = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const cache = new Map<string, Intl.NumberFormat | null>();

function currencyFormat(code: string): Intl.NumberFormat | null {
  const cached = cache.get(code);
  if (cached !== undefined) return cached;
  let format: Intl.NumberFormat | null = null;
  try {
    format = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: code });
  } catch {
    format = null; // not a valid ISO 4217 code
  }
  cache.set(code, format);
  return format;
}

/**
 * Format minor units for display. An empty currency gives a plain number; a
 * code Intl does not accept is shown after the number instead of throwing.
 */
export function formatMoney(minor: number, currency: string): string {
  const major = minor / 100;
  if (!currency) return plain.format(major);
  const format = currencyFormat(currency);
  return format ? format.format(major) : `${plain.format(major)} ${currency}`;
}

export type Interval = 'weekly' | 'monthly' | 'yearly';

const PERIOD_WORD: Record<Interval, string> = {
  weekly: 'week',
  monthly: 'month',
  yearly: 'year',
};

/** "12.99 / month" style text for the amount charged each period. */
export function formatPerPeriod(minor: number, currency: string, interval: Interval): string {
  return `${formatMoney(Math.abs(minor), currency)} / ${PERIOD_WORD[interval]}`;
}

/** Spoken form: "$12.99 a month". */
export function speakPerPeriod(minor: number, currency: string, interval: Interval): string {
  return `${formatMoney(Math.abs(minor), currency)} a ${PERIOD_WORD[interval]}`;
}
