/**
 * stableId.ts
 * Deterministic hash for RecurringCharge ids.
 * Uses djb2 — no randomness, no Date, pure function.
 */

/** djb2 hash → 32-bit unsigned integer. */
function djb2(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h) ^ (s.charCodeAt(i) | 0);
    h = h >>> 0; // keep unsigned 32-bit
  }
  return h;
}

/**
 * Returns a stable 10-character lowercase hex id for a RecurringCharge.
 * The same (merchant, currency, interval, seriesIndex) always produces the same id.
 */
export function stableId(
  merchant: string,
  currency: string,
  interval: string,
  seriesIndex: number,
): string {
  const key = `${merchant}|${currency}|${interval}|${seriesIndex}`;
  const h = djb2(key);
  return h.toString(16).padStart(8, '0');
}
