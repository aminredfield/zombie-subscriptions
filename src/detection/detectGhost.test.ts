import { describe, it, expect } from 'vitest';
import { isGhost, isGhostGroup, GHOST_NOTE } from './detectGhost.js';

describe('isGhost (raw descriptor rule)', () => {
  it('"PMT 009182" → true: 3 letters, 6 digits (mostly digits)', () => {
    expect(isGhost('PMT 009182', 'Pmt')).toBe(true);
  });
  it('"PP*8837XQ" → true: symbols and digits dominate', () => {
    expect(isGhost('PP*8837XQ', 'Pp*8837xq')).toBe(true);
  });
  it('"VEX" → false: a readable three-letter name', () => {
    expect(isGhost('VEX', 'Vex')).toBe(false);
  });
  it('"GRIMBYTE CLOUD" → false: readable name', () => {
    expect(isGhost('GRIMBYTE CLOUD', 'Grimbyte Cloud')).toBe(false);
  });
  it('an unfamiliar but readable name → false', () => {
    expect(isGhost('ZORBLAX HOLLOW', 'Zorblax Hollow')).toBe(false);
  });
  it('"AB" → true: fewer than 3 letters', () => {
    expect(isGhost('AB', 'Ab')).toBe(true);
  });
  it('"X1Y" → true: only 2 letters', () => {
    expect(isGhost('X1Y')).toBe(true);
  });
  it('"123" → true: no letters', () => {
    expect(isGhost('123')).toBe(true);
  });
  it('empty string → true', () => {
    expect(isGhost('')).toBe(true);
  });
  it('only a processor prefix (normalised name empty) → true', () => {
    expect(isGhost('PAYPAL *', '')).toBe(true);
  });
  it('known merchant is never a Ghost, even with a noisy raw string', () => {
    expect(isGhost('CRYPT FITNESS 8837 12', 'Crypt Fitness')).toBe(false);
    expect(isGhost('CF*88', 'Crypt Fitness')).toBe(false);
  });
  it('has no short-name shortcut: four-letter readable name → false', () => {
    expect(isGhost('ABCD', 'Abcd')).toBe(false);
  });
});

describe('isGhostGroup', () => {
  it('Ghost only when every distinct raw descriptor is unreadable', () => {
    expect(isGhostGroup(['PMT 009182', 'PMT 009182'], 'Pmt')).toBe(true);
    expect(isGhostGroup(['PMT 009182', 'PMT STREAMING'], 'Pmt')).toBe(false);
  });
  it('known merchant → false', () => {
    expect(isGhostGroup(['CF*88'], 'Crypt Fitness')).toBe(false);
  });
});

describe('Ghost wording', () => {
  it('uses the agreed phrase and never says fraud', () => {
    expect(GHOST_NOTE).toBe('Unknown recurring charge — check it.');
    expect(GHOST_NOTE).not.toMatch(/fraud/i);
  });
});
