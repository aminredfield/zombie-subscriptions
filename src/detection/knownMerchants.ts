/**
 * knownMerchants.ts
 * Fictional brand aliases used for Doppelganger detection.
 * Maps normalised merchant name → canonical service key.
 *
 * IMPORTANT: no real brand names, no trademarks.
 */

/**
 * Map normalised merchant name → canonical service key.
 * Two merchants that map to the same key are treated as Doppelgangers.
 */
export const KNOWN_MERCHANT_ALIASES: ReadonlyMap<string, string> = new Map<string, string>([
  ['Grimbyte Cloud', 'grimbyte-cloud'],
  ['Grimbyte Storage', 'grimbyte-cloud'],
  ['Haunt Stream', 'haunt-stream'],
  ['Haunt & Stream', 'haunt-stream'],
  ['Crypt Fit', 'crypt-fitness'],
  ['Crypt Fitness', 'crypt-fitness'],
]);

/** Returns true if the merchant name is in the known-merchant map. */
export function isKnownMerchant(merchant: string): boolean {
  return KNOWN_MERCHANT_ALIASES.has(merchant);
}
