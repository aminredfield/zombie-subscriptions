/**
 * write-samples.ts — `npm run samples`
 *
 * Writes the SYNTHETIC sample statements for judges and the demo video into
 * samples/ at the repo root, using the same builders the tests use:
 *   - gravebank-statement.SYNTHETIC.pdf  (header-band layout, with the Ghost
 *     "Card payment · merchant …1882")
 *   - gravebank-statement.SYNTHETIC.xlsx
 * Every name, number and brand in them is fictional.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SAMPLE_FILES } from '../src/test/samples.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'samples');
mkdirSync(dir, { recursive: true });

for (const [name, build] of Object.entries(SAMPLE_FILES)) {
  const path = join(dir, name);
  const bytes = build();
  writeFileSync(path, bytes);
  process.stdout.write(`wrote ${relative(root, path)} (${bytes.byteLength} bytes)\n`);
}
