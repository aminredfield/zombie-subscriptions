/**
 * gravebankIrregular.ts — a SYNTHETIC Gravebank statement with no subscriptions
 * at all: card payments are irregular purchases (different amounts, no rhythm).
 * One merchant has 130 payments over 12 months; several have 3–6. Descriptions
 * follow the real export shape ("Оплата по карте МПС UZS … по MID … в TID …
 * сог-но RRN … в UBCL_…xml, date time"), wrapped over 6–8 lines.
 * Deterministic: a seeded generator, so every run builds the same statement.
 */
import type { GraveRecord } from './gravebank.js';

/** mulberry32: a tiny seeded PRNG. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad = (n: number, w: number): string => String(n).padStart(w, '0');

function isoDay(base: number, offsetDays: number): string {
  return new Date(base + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

/** Split words into printed lines of at most `width` characters. */
function wrap(text: string, width = 44): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    if (line && `${line} ${word}`.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/** The merchant ids: one busy merchant and five occasional ones. */
export const IRREGULAR_MIDS = {
  busy: '000000010005501',
  occasional: ['000000010006602', '000000010007703', '000000010008804', '000000010009905', '000000010001106'],
} as const;

function payment(mid: string, tid: string, date: string, minor: number, random: () => number, n: number): GraveRecord {
  const hh = pad(Math.floor(random() * 24), 2);
  const mm = pad(Math.floor(random() * 60), 2);
  const ss = pad(Math.floor(random() * 60), 2);
  const rrn = `${date.replace(/-/g, '').slice(2)}${pad(Math.floor(random() * 1e10), 10)}`;
  const file = `UBCL_us-on-us_card_${date.replace(/-/g, '')}_${pad(1000 + n, 4)}_14_2_001.xml`;
  const text = `Оплата по карте МПС UZS 491699******4026 по MID ${mid} в TID ${tid} сог-но RRN ${rrn} в ${file}, ${date} ${hh}.${mm}.${ss}`;
  return { date, time: `${hh}:${mm}:${ss}`, docNo: `I${n}`, amount: (minor / 100).toFixed(2), lines: wrap(text) };
}

export interface IrregularOptions {
  /** Chance repeats in the busy shop: this many purchases of one identical amount, a week apart (2–4). */
  chanceRepeats?: number;
  /** Same-day pairs in the busy shop: this many days with two purchases of the same amount. */
  sameDayPairs?: number;
  /** A monthly membership at the busy shop: this many monthly charges of one price (3+). */
  membershipMonths?: number;
}

/** The price of the busy shop's membership, when there is one. */
export const MEMBERSHIP_AMOUNT = '49900.00';

/** 130 irregular payments to one merchant and 3–6 to each of five others, over 12 months of 2025. */
export function irregularRecords(seed = 1031, options: IrregularOptions = {}): GraveRecord[] {
  const random = rng(seed);
  const base = Date.UTC(2025, 0, 1);
  const out: GraveRecord[] = [];
  let n = 0;
  // The busy merchant: 130 days picked at random from the year, amounts from 3 000 to 250 000 UZS.
  const days = new Set<number>();
  while (days.size < 130) days.add(Math.floor(random() * 365));
  for (const d of [...days].sort((a, b) => a - b)) {
    const minor = Math.round((3000 + random() * 247_000) * 100);
    out.push(payment(IRREGULAR_MIDS.busy, '10005501', isoDay(base, d), minor, random, n++));
  }
  // Chance repeats: the same basket bought a few weeks running (not a subscription).
  for (let k = 0; k < (options.chanceRepeats ?? 0); k++) {
    out.push(payment(IRREGULAR_MIDS.busy, '10005501', isoDay(base, 60 + k * 7), 1_870_000, random, n++));
  }
  // Same-day pairs: two identical purchases on one day.
  for (let k = 0; k < (options.sameDayPairs ?? 0); k++) {
    const day = 100 + k * 23;
    const minor = Math.round((5000 + random() * 50_000) * 100);
    out.push(payment(IRREGULAR_MIDS.busy, '10005501', isoDay(base, day), minor, random, n++));
    out.push(payment(IRREGULAR_MIDS.busy, '10005501', isoDay(base, day), minor, random, n++));
  }
  // A real monthly membership billed by the same shop, on the 3rd of each month.
  for (let k = 0; k < (options.membershipMonths ?? 0); k++) {
    const date = new Date(Date.UTC(2025, k, 3)).toISOString().slice(0, 10);
    out.push(payment(IRREGULAR_MIDS.busy, '10005501', date, Math.round(Number(MEMBERSHIP_AMOUNT) * 100), random, n++));
  }
  // Occasional merchants: 3–6 payments each, scattered, never the same amount twice.
  IRREGULAR_MIDS.occasional.forEach((mid, i) => {
    const count = 3 + (i % 4);
    for (let k = 0; k < count; k++) {
      const day = Math.floor(random() * 365);
      const minor = Math.round((10_000 + random() * 900_000) * 100) + k * 137;
      out.push(payment(mid, `1000660${i}`, isoDay(base, day), minor, random, n++));
    }
  });
  return out.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
}
