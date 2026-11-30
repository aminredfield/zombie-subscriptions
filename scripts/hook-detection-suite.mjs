#!/usr/bin/env node
/**
 * hook-detection-suite.mjs
 *
 * Called by the detection-suite-on-save Kiro hook.
 * Runs the full unit and property-based suite; surfaces fast-check counterexamples.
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
} catch { /* no stdin context */ }

const cwd = ctx.workspaceRoot ?? root;

let out = '';
let failed = false;
try {
  out = execSync('npm test', { cwd, stdio: 'pipe' }).toString();
} catch (e) {
  out = ((e.stdout ?? '') + (e.stderr ?? '') || String(e)).toString();
  failed = true;
}

// Surface fast-check counterexamples first
const fcLines = out.split('\n').filter((l) => /counterexample|seed|shrunk/i.test(l));
if (fcLines.length) {
  console.log('⚠ fast-check counterexample found:');
  console.log(fcLines.join('\n'));
  console.log();
}

// Summary
const summary = out.split('\n')
  .filter((l) => l.match(/Test Files|Tests |FAIL|PASS|Error|×|✓/))
  .slice(0, 15)
  .join('\n');
console.log(failed ? 'FAIL  npm test' : 'PASS  npm test');
if (summary) console.log(summary);
