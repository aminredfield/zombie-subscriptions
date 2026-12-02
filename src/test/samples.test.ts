// @vitest-environment node
/**
 * The committed samples/ files are exactly what `npm run samples` writes, and
 * every one is marked SYNTHETIC in its name.
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SAMPLE_FILES } from './samples.js';

const dir = join(process.cwd(), 'samples');

describe('samples/', () => {
  it('holds only SYNTHETIC files, one per builder', () => {
    const names = readdirSync(dir).sort();
    expect(names).toEqual(Object.keys(SAMPLE_FILES).sort());
    for (const name of names) expect(name).toContain('SYNTHETIC');
  });

  it.each(Object.entries(SAMPLE_FILES))('%s matches its builder (run `npm run samples` after changing a builder)', (name, build) => {
    const path = join(dir, name);
    expect(existsSync(path)).toBe(true);
    expect(Buffer.from(readFileSync(path)).equals(Buffer.from(build()))).toBe(true);
  });
});
