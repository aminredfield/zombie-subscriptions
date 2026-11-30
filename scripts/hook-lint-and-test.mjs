#!/usr/bin/env node
/**
 * hook-lint-and-test.mjs
 *
 * Called by the lint-and-test-on-save Kiro hook.
 * Reads JSON context from stdin; uses ctx.file to run ESLint and vitest --related.
 */
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

let ctx = {};
try {
  const raw = readFileSync(0, 'utf-8');
  ctx = JSON.parse(raw);
} catch { /* no stdin context — still run with defaults */ }

const file = ctx.file ?? ctx.hookEvent?.file ?? '';
const cwd = ctx.workspaceRoot ?? root;

if (!file) {
  console.log('lint-and-test-on-save: no file path in context');
  process.exit(0);
}

const results = [];

// ESLint the saved file
try {
  execSync(`npx eslint "${file}"`, { cwd, stdio: 'pipe' });
  results.push(`PASS  lint: ${file}`);
} catch (e) {
  const out = ((e.stdout ?? '') + (e.stderr ?? '') || String(e))
    .toString().trim().split('\n').slice(0, 8).join('\n       ');
  results.push(`FAIL  lint:\n       ${out}`);
}

// vitest --related for the saved file
try {
  execSync(`npx vitest related "${file}" --run`, { cwd, stdio: 'pipe' });
  results.push(`PASS  tests related to: ${file}`);
} catch (e) {
  const out = ((e.stdout ?? '') + (e.stderr ?? '') || String(e)).toString().trim();
  const relevant = out.split('\n')
    .filter((l) => l.match(/FAIL|Error|AssertionError|×/))
    .slice(0, 10)
    .join('\n       ');
  results.push(`FAIL  tests:\n       ${relevant || out.slice(0, 400)}`);
}

console.log(results.join('\n'));
