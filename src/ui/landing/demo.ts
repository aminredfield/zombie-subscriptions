/**
 * demo.ts
 * The haunted demo statement. It is imported at build time with ?raw, so it is
 * part of the bundle and is never fetched (connect-src 'none' would block that).
 * All brands in it are fictional.
 */

import demoCsv from '../../fixtures/demo-statement.SYNTHETIC.csv?raw';

export function loadDemoStatement(): string {
  return demoCsv;
}
