/**
 * merchantKey.ts — a stable merchant key from a long, noisy bank description.
 *
 * Statement descriptions carry tokens that differ on every row (RRN numbers,
 * file names, timestamps, masked card numbers, zero-width spaces). They are
 * stripped first, so the same merchant always gets the same key. Card payments
 * that name no merchant are keyed by their merchant id (MID) or terminal id.
 */

import { ISO_CODES } from './headerRow.js';

/** Zero-width characters and the word joiner. */
const ZERO_WIDTH = /[\u200B-\u200D\u2060\uFEFF]/g;

/** Remove every token that changes from row to row; collapse whitespace. */
export function stripVolatile(text: string): string {
  return text
    .replace(ZERO_WIDTH, '')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/\bRRN\s*[:№#]?\s*[A-Za-z0-9]+/gi, ' ')
    .replace(/\b[\w.-]+\.(?:xml|json|txt|csv|dat|log)\b/gi, ' ')
    .replace(/\b\d{4}-\d{2}-\d{2}(?:[T ]\d{1,2}:\d{2}(?::\d{2})?(?:\.\d+)?Z?)?/g, ' ')
    .replace(/\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/g, ' ')
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, ' ')
    .replace(/\b\d{4,6}[\s-]*[*xX•]{2,}[\s*xX•-]*\d{4}\b/g, ' ')
    .replace(/[*•]{2,}\s*\d{4}\b/g, ' ')
    .replace(/(?:№|#)\s*\d+/g, ' ')
    .replace(/\b\d{6,}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface CardIds {
  mid?: string;
  tid?: string;
}

/** The merchant id and terminal id digits, read from the raw text. */
export function cardIds(raw: string): CardIds {
  const text = raw.replace(ZERO_WIDTH, '');
  const mid = /\bMID\s*[:№#]?\s*(\d{4,})/i.exec(text)?.[1];
  const tid = /\bTID\s*[:№#]?\s*(\d{4,})/i.exec(text)?.[1];
  return { ...(mid ? { mid } : {}), ...(tid ? { tid } : {}) };
}

/** Leading phrases that say which way the money went, longest first. */
const PHRASES: readonly string[] = [
  'оплата товаров и услуг',
  'оплата по карте',
  'возврат оплаты',
  'перевод с карты',
  'перевод на карту',
  'card payment',
  'поступление',
  'зачисление',
  'списание',
  'покупка',
  'возврат',
  'оплата',
  "to'lov",
  'purchase',
  'payment',
  'refund',
  'deposit',
];

const PAYMENT_WORDS = /(оплат|списан|покуп|payment|purchase|to'lov|debit)/i;
const REFUND_WORDS = /(возврат|refund|reversal|отмена)/i;

/** True when a group's leading words mean money paid out (never a refund). */
export function isPaymentPhrase(phrase: string): boolean {
  return PAYMENT_WORDS.test(phrase) && !REFUND_WORDS.test(phrase);
}

/** The known direction phrase a description starts with ("Оплата по карте"), or null. */
export function knownPhrase(description: string): string | null {
  const clean = stripVolatile(description);
  const lower = clean.toLowerCase();
  for (const p of PHRASES) {
    if (lower.startsWith(p) && !/\p{L}/u.test(lower.charAt(p.length))) return clean.slice(0, p.length);
  }
  return null;
}

/** Leading words of a description: a known phrase, or the first two words (a grouping label only). */
export function directionPhrase(description: string): string {
  const known = knownPhrase(description);
  if (known) return known;
  const clean = stripVolatile(description);
  const words: string[] = [];
  for (const token of clean.split(' ')) {
    if (!/^\p{L}+$/u.test(token) || words.length === 2) break;
    words.push(token);
  }
  return words.length > 0 ? words.join(' ') : 'Other';
}

/**
 * Where the noise starts: a merchant name comes before any id, RRN, file name,
 * timestamp, document number or "label:" note. (A masked card number is
 * stripped, not cut at: it often comes before the name.)
 */
const NOISE_STARTS: readonly RegExp[] = [
  /\b(?:MID|TID|RRN)\b/i,
  /\b[\w.-]+\.(?:xml|json|txt|csv|dat|log)\b/i,
  /\b\d{4}-\d{2}-\d{2}/,
  /\b\d{1,2}[./]\d{1,2}[./]\d{2,4}\b/,
  /\b\d{1,2}:\d{2}\b/,
  /(?:№|#)\s*\d/,
  /(?<!\p{L})\p{L}+:/u,
];

/** The description up to the first noise token. */
function head(text: string): string {
  let end = text.length;
  for (const re of NOISE_STARTS) {
    const m = re.exec(text);
    if (m && m.index > 0 && m.index < end) end = m.index;
  }
  return text.slice(0, end);
}

/** Words that never make a merchant name on their own. */
const FILLER = new Set([
  'по', 'в', 'во', 'на', 'с', 'со', 'у', 'от', 'и', 'для', 'к', 'через', 'за',
  'the', 'at', 'in', 'of', 'on', 'by', 'to', 'via', 'for',
  'card', 'карте', 'карты', 'картой', 'карта', 'terminal', 'терминал', 'терминале',
  'merchant', 'мерчант', 'операция', 'operation', 'mid', 'tid',
]);

/**
 * Words a card payment carries that never name the merchant: payment-network
 * words ("МПС", "MPS" and the network names), agreement abbreviations
 * ("сог-но"). Like the processor prefixes in parser/normaliseDescriptor.ts,
 * network names appear here only as code-level literals for stripping; they
 * are never shown.
 */
const NETWORK_WORDS = new Set([
  'мпс', 'mps', 'visa', 'humo', 'uzcard', 'mastercard', 'maestro', 'mir', 'мир', 'unionpay', 'amex', 'jcb',
  'сог-но', 'согл', 'согласно', 'card', 'карта',
]);

/** Filler, network words and currency codes ("UZS", "usd") are noise, never a name. */
export function isNoiseWord(word: string): boolean {
  const lower = word.toLowerCase();
  return FILLER.has(lower) || NETWORK_WORDS.has(lower) || ISO_CODES.has(word.toUpperCase());
}

/**
 * What is left once the direction phrase, ids and filler words are gone. With a
 * merchant or terminal id, only the text before the id can be a name; the lines
 * after it are status and channel notes.
 */
function nameLeft(clean: string, phrase: string, hasIds: boolean): string {
  let rest = clean.toLowerCase().startsWith(phrase.toLowerCase()) ? clean.slice(phrase.length) : clean;
  if (hasIds) rest = rest.split(/\b(?:MID|TID)\b/i)[0] ?? '';
  const words = rest
    .replace(/\b(?:MID|TID)\b\s*[:№#]?\s*\d*/gi, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter((w) => w !== '' && !isNoiseWord(w));
  const name = words.join(' ');
  return (name.match(/\p{L}/gu) ?? []).length >= 3 ? name : '';
}

/**
 * The merchant key for one description. A readable name when there is one
 * ("Refund " in front for money-in refunds, so they still attach to the
 * charge). Otherwise "MID000000010001882" (letters and digits only, so the
 * normaliser keeps the digits and the charge stays a Ghost candidate).
 */
export function merchantKey(description: string): string {
  const clean = stripVolatile(description);
  // Only a known direction phrase is removed from the name; unknown first words are part of it.
  const phrase = knownPhrase(description) ?? '';
  const refund = REFUND_WORDS.test(phrase) ? 'Refund ' : '';
  const ids = cardIds(description);
  const named = stripVolatile(head(description.replace(ZERO_WIDTH, '')));
  const name = nameLeft(named, phrase, ids.mid !== undefined || ids.tid !== undefined);
  if (name) return refund + name;
  if (ids.mid) return `${refund}MID${ids.mid}`;
  if (ids.tid) return `${refund}TID${ids.tid}`;
  return clean || description.trim();
}

/** "Card payment · merchant …1882" for a key made from a merchant or terminal id, else null. */
export function cardPaymentLabel(key: string): string | null {
  const m = /^(?:Refund\s+)?(MID|TID)(\d{4,})$/i.exec(key.trim());
  if (!m) return null;
  const digits = m[2] ?? '';
  const kind = (m[1] ?? '').toUpperCase() === 'MID' ? 'merchant' : 'terminal';
  return `Card payment · ${kind} …${digits.slice(-4)}`;
}
