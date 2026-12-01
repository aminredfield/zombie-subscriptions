/**
 * detectGhost.ts
 * Identify recurring charges whose merchant descriptor cannot be decoded.
 *
 * Rule (statements.md), applied to the RAW descriptors of a group, before
 * normalisation strips reference digits. "PMT 009182" (3 letters, 6 digits)
 * is mostly digits, so it is a Ghost. "VEX" (3 letters, no digits) is a
 * readable name, so it is not.
 *
 * A raw descriptor is a Ghost when:
 *  - it has fewer than 3 letters, OR
 *  - non-letter, non-space characters outnumber letters (mostly digits or
 *    symbols), OR
 *  - nothing is left once the processor prefix is stripped (the normalised
 *    name is empty).
 *
 * A readable but unfamiliar name is NOT a Ghost. A known-merchant-map entry
 * is NEVER a Ghost.
 */

import { isKnownMerchant } from './knownMerchants.js';

export const GHOST_NOTE = 'Unknown recurring charge — check it.';

function letterCount(s: string): number {
  return (s.match(/\p{L}/gu) ?? []).length;
}

function symbolCount(s: string): number {
  return (s.match(/[^\p{L}\s]/gu) ?? []).length;
}

/**
 * True when one raw descriptor is unreadable.
 *
 * @param rawDescriptor - Verbatim descriptor from the statement.
 * @param normalisedMerchant - Normalised name; used for the known-merchant
 *   exemption and to detect "only a processor prefix" (empty after stripping).
 */
export function isGhost(rawDescriptor: string, normalisedMerchant?: string): boolean {
  if (normalisedMerchant !== undefined) {
    if (isKnownMerchant(normalisedMerchant)) return false;
    if (normalisedMerchant.trim() === '') return true;
  }

  const raw = rawDescriptor.trim();
  const letters = letterCount(raw);
  if (letters < 3) return true;
  return symbolCount(raw) > letters;
}

/**
 * True when every distinct raw descriptor of a group is unreadable. One
 * readable descriptor is enough to keep the group from being a Ghost.
 */
export function isGhostGroup(rawDescriptors: readonly string[], merchant: string): boolean {
  if (isKnownMerchant(merchant)) return false;
  const distinct = [...new Set(rawDescriptors)];
  if (distinct.length === 0) return isGhost('', merchant);
  return distinct.every((raw) => isGhost(raw, merchant));
}
