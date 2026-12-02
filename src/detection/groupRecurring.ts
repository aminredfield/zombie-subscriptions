/**
 * groupRecurring.ts
 * Groups pre-processed transactions into RecurringCharge objects.
 * Pure functions; inputs are never mutated.
 */

import type { Transaction } from '../parser/types.js';
import type { RecurringCharge } from './types.js';
import { stableId } from './stableId.js';
import { compareTransactions, dateDiffDays } from './preprocess.js';

export type Interval = 'weekly' | 'monthly' | 'yearly';

const BAND: Record<Interval, readonly [number, number]> = {
  weekly: [5, 9],
  monthly: [28, 33],
  yearly: [355, 375],
};

/** A series may skip at most this many intervals (2 = one missed charge, 3 = two). */
const MAX_MULTIPLE = 3;

/**
 * Classify a day-gap into a recurring interval, or null if unrecognised.
 * Quarterly (~91) and semi-annual (~183) are explicitly NOT classified.
 */
export function classifyGap(days: number): Interval | null {
  if (days >= 5 && days <= 9) return 'weekly';
  if (days >= 28 && days <= 33) return 'monthly';
  if (days >= 355 && days <= 375) return 'yearly';
  return null;
}

/**
 * Returns k (1, 2 or 3) when `days` is k intervals long within the band
 * tolerance, so a missed charge does not break a series. Returns 0 otherwise.
 */
export function gapMultiple(days: number, interval: Interval): number {
  const [lo, hi] = BAND[interval];
  for (let k = 1; k <= MAX_MULTIPLE; k++) {
    if (days >= lo * k && days <= hi * k) return k;
  }
  return 0;
}

/**
 * Split a date-sorted list of transactions into series by cadence.
 *
 * Greedy clustering: each transaction extends the series it fits best, or
 * starts a new one. A series first commits to an interval through a single
 * interval gap (1x). Once committed, a gap of 2x or 3x the interval also
 * continues it (missed charges). Uncommitted series never accept multiples,
 * so quarterly charges (~91 days) cannot become a monthly series.
 *
 * This keeps interleaved series (15th and 28th of every month) apart.
 */
export function splitByCadence(sorted: Transaction[]): Transaction[][] {
  const first = sorted[0];
  if (!first) return [];

  type Series = { interval: Interval | null; txns: Transaction[] };
  const series: Series[] = [{ interval: null, txns: [first] }];

  for (let i = 1; i < sorted.length; i++) {
    const curr = sorted[i];
    if (!curr) continue;
    let bestIdx = -1;
    let bestK = Infinity;
    let bestDays = Infinity;

    for (let si = 0; si < series.length; si++) {
      const s = series[si];
      if (!s) continue;
      const last = s.txns[s.txns.length - 1];
      if (!last) continue;
      const days = dateDiffDays(last.date, curr.date);
      const k = s.interval === null ? (classifyGap(days) !== null ? 1 : 0) : gapMultiple(days, s.interval);
      if (k === 0) continue;
      if (k < bestK || (k === bestK && days < bestDays)) {
        bestK = k;
        bestDays = days;
        bestIdx = si;
      }
    }

    const chosen = bestIdx === -1 ? undefined : series[bestIdx];
    if (!chosen) {
      series.push({ interval: null, txns: [curr] });
      continue;
    }
    if (chosen.interval === null) {
      chosen.interval = classifyGap(bestDays);
    }
    chosen.txns.push(curr);
  }

  return series.map((s) => s.txns);
}

/** Two prices count as the same when they are within this share of each other (card-currency drift). */
export const SAME_PRICE_TOLERANCE = 0.03;

/** The price of one charge: the original amount when the statement has one, else the card amount. */
function price(t: Transaction): number {
  return Math.abs(t.originalAmount !== undefined && t.originalAmount !== 0 ? t.originalAmount : t.amount);
}

/**
 * True when a series has a price that repeats: at least two charges, and at
 * least half of them, cost the same (within SAME_PRICE_TOLERANCE). A
 * subscription keeps its price, or creeps up in steps that then repeat (a
 * Vampire). Irregular purchases at the same shop almost never repeat a price,
 * so a run of them that happens to fall a week or a month apart is not a
 * subscription.
 */
export function hasSteadyPrice(series: readonly Transaction[]): boolean {
  const prices = series.map(price);
  let mode = 0;
  for (const p of prices) {
    const same = prices.filter((q) => Math.abs(q - p) <= p * SAME_PRICE_TOLERANCE).length;
    if (same > mode) mode = same;
  }
  return mode >= 2 && mode * 2 >= prices.length;
}

/** Returns the interval that appears most often among consecutive 1x gaps. */
export function dominantInterval(txns: Transaction[]): Interval | null {
  if (txns.length < 2) return null;
  const counts: Record<Interval, number> = { weekly: 0, monthly: 0, yearly: 0 };
  for (let i = 1; i < txns.length; i++) {
    const prev = txns[i - 1];
    const curr = txns[i];
    if (!prev || !curr) continue;
    const band = classifyGap(dateDiffDays(prev.date, curr.date));
    if (band) counts[band]++;
  }
  let best: Interval | null = null;
  let max = 0;
  for (const interval of ['weekly', 'monthly', 'yearly'] as const) {
    if (counts[interval] > max) {
      max = counts[interval];
      best = interval;
    }
  }
  return best;
}

const ANNUAL_FACTOR: Record<Interval, number> = {
  weekly: 52,
  monthly: 12,
  yearly: 1,
};

const REFUND_WORDS = /^(refund(ed)?|reversal|return(ed)?|credit|возврат)$/i;

/** Remove refund words from a normalised descriptor so it matches the charge's merchant. */
export function stripRefundWords(descriptor: string): string {
  return descriptor
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((w) => w !== '' && !REFUND_WORDS.test(w))
    .join(' ')
    .trim();
}

/** Deterministic order for groups: annual cost descending, then id. */
export function compareCharges(a: RecurringCharge, b: RecurringCharge): number {
  return b.annualCost - a.annualCost || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/**
 * Pick the group a refund belongs to: same merchant (after stripping refund
 * words) and currency, whose latest charge on or before the refund date is
 * the closest. Returns undefined when no earlier charge exists.
 */
function findRefundTarget(
  refund: Transaction,
  charges: readonly RecurringCharge[],
): RecurringCharge | undefined {
  const key = stripRefundWords(refund.normalisedDescriptor).toLowerCase();
  if (!key) return undefined;

  let best: RecurringCharge | undefined;
  let bestDate = '';
  for (const c of charges) {
    if (c.currency !== refund.currency || c.merchant.toLowerCase() !== key) continue;
    let lastBefore = '';
    for (const t of c.transactions) {
      if (t.date <= refund.date && t.date > lastBefore) lastBefore = t.date;
    }
    if (!lastBefore) continue;
    if (lastBefore > bestDate || (lastBefore === bestDate && best !== undefined && c.id < best.id)) {
      best = c;
      bestDate = lastBefore;
    }
  }
  return best;
}

/**
 * Build RecurringCharge objects from pre-processed spending transactions.
 *
 * Rows that repeat the same date and amount (a double charge) never start a
 * series of their own. They are attached to the series holding the first row,
 * so both stay visible in the group.
 */
export function groupRecurring(
  spending: Transaction[],
  refunds: Transaction[],
): RecurringCharge[] {
  const buckets = new Map<string, Transaction[]>();
  for (const t of [...spending].sort(compareTransactions)) {
    const key = `${t.normalisedDescriptor}\x00${t.currency}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(t);
    else buckets.set(key, [t]);
  }

  const charges: RecurringCharge[] = [];

  for (const [key, sorted] of buckets) {
    const sep = key.indexOf('\x00');
    const merchant = key.slice(0, sep);
    const currency = key.slice(sep + 1);

    const primary: Transaction[] = [];
    const repeats: Transaction[] = [];
    const seen = new Set<string>();
    for (const t of sorted) {
      const k = `${t.date}|${t.amount}`;
      if (seen.has(k)) repeats.push(t);
      else {
        seen.add(k);
        primary.push(t);
      }
    }

    const validSubs = splitByCadence(primary)
      .filter((sg) => sg.length >= 2 && hasSteadyPrice(sg))
      .map((sg) => ({ sg, interval: dominantInterval(sg) }))
      .filter((x): x is { sg: Transaction[]; interval: Interval } => x.interval !== null);

    validSubs.sort((a, b) => compareTransactions(a.sg[0], b.sg[0]));

    validSubs.forEach(({ sg, interval }, si) => {
      const doubles = repeats.filter((r) => sg.some((p) => p.date === r.date && p.amount === r.amount));
      const all = [...sg, ...doubles].sort(compareTransactions);
      const latest = all[all.length - 1];
      charges.push({
        id: stableId(merchant, currency, interval, si),
        merchant,
        interval,
        transactions: all,
        latestAmount: latest.amount,
        currency,
        annualCost: Math.abs(latest.amount) * ANNUAL_FACTOR[interval],
        monsters: [],
        relatedRefunds: [],
      });
    });
  }

  const refundsById = new Map<string, Transaction[]>();
  for (const r of [...refunds].sort(compareTransactions)) {
    const target = findRefundTarget(r, charges);
    if (!target) continue;
    const list = refundsById.get(target.id);
    if (list) list.push(r);
    else refundsById.set(target.id, [r]);
  }

  return charges
    .map((c) => ({ ...c, relatedRefunds: refundsById.get(c.id) ?? [] }))
    .sort(compareCharges);
}
