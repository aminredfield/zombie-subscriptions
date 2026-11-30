#!/usr/bin/env node
/**
 * pre-commit-check.mjs
 *
 * Runs the same checks as the pre-commit-check Kiro hook.
 * Can also be invoked directly: node scripts/pre-commit-check.mjs
 */
import { execSync } from 'node:child_process';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cwd = join(__dirname, '..');

const results = [];
let allPass = true;

function pass(label) {
  results.push('  PASS  ' + label);
}
function fail(label, detail) {
  results.push('  FAIL  ' + label + (detail ? ':\n         ' + detail : ''));
  allPass = false;
}
function run(cmd) {
  return execSync(cmd, { cwd, stdio: 'pipe' }).toString();
}

// ── 1. .kiro must NOT be in .gitignore ────────────────────────────────────────
try {
  const gi = readFileSync(join(cwd, '.gitignore'), 'utf-8');
  const lines = gi.split('\n').map((l) => l.trim()).filter(Boolean);
  const ignoresKiro = lines.some((l) => l === '.kiro' || l === '.kiro/' || l === '/.kiro');
  if (ignoresKiro) fail('.gitignore must not ignore .kiro');
  else pass('.kiro not in .gitignore');
} catch {
  fail('.gitignore not found');
}

// ── 2. LICENSE exists ─────────────────────────────────────────────────────────
if (existsSync(join(cwd, 'LICENSE'))) pass('LICENSE exists');
else fail('LICENSE missing');

// ── 3. Staged CSVs must be synthetic ──────────────────────────────────────────
try {
  const staged = run('git diff --cached --name-only').trim().split('\n').filter(Boolean);
  const csvFiles = staged.filter((f) => f.endsWith('.csv'));
  let csvOk = true;
  for (const f of csvFiles) {
    if (!basename(f).includes('SYNTHETIC')) {
      fail('staged CSV missing SYNTHETIC in filename', f);
      csvOk = false;
      continue;
    }
    const abs = join(cwd, f);
    if (existsSync(abs)) {
      const firstLine = readFileSync(abs, 'utf-8').split('\n')[0] ?? '';
      if (!firstLine.includes('SYNTHETIC')) {
        fail('staged CSV missing SYNTHETIC in first line', f);
        csvOk = false;
      }
    }
  }
  if (csvOk) pass('staged CSV files are synthetic (or none staged)');
} catch (e) {
  fail('git staged CSV check', String(e instanceof Error ? e.message : e).slice(0, 120));
}

// ── 4. No obvious secrets in staged files ─────────────────────────────────────
const SECRET_RE = /(api[_-]?key|secret|password|token|private[_-]?key)\s*[:=]\s*['"][^\s'"]{8,}/i;
try {
  const staged = run('git diff --cached --name-only').trim().split('\n').filter(Boolean);
  let secretOk = true;
  for (const f of staged) {
    const abs = join(cwd, f);
    if (!existsSync(abs)) continue;
    if (statSync(abs).size > 500_000) continue;
    const content = readFileSync(abs, 'utf-8');
    if (SECRET_RE.test(content)) {
      fail('possible secret in staged file', f);
      secretOk = false;
    }
  }
  if (secretOk) pass('no obvious secrets in staged files');
} catch (e) {
  fail('secret scan', String(e instanceof Error ? e.message : e).slice(0, 120));
}

// ── 5–8. npm scripts ──────────────────────────────────────────────────────────
const steps = [
  ['npm run lint', 'npm run lint'],
  ['npm test', 'npm test'],
  ['npm run build', 'npm run build'],
  ['npm run test:csp', 'npm run test:csp'],
];

for (const [label, cmd] of steps) {
  try {
    execSync(cmd, { cwd, stdio: 'pipe' });
    pass(label);
  } catch (e) {
    const raw = e instanceof Error
      ? ((e.stdout ?? '') + (e.stderr ?? '') || e.message)
      : String(e);
    const trimmed = raw
      .toString()
      .trim()
      .split('\n')
      .filter((l) => l.trim())
      .slice(0, 8)
      .join('\n         ');
    fail(label, trimmed);
  }
}

// ── Report ────────────────────────────────────────────────────────────────────
console.log('\n=== Pre-commit check ===');
console.log(results.join('\n'));
console.log(
  '\n' +
    (allPass
      ? 'ALL CHECKS PASSED — safe to commit.'
      : 'CHECKS FAILED — do not commit until fixed.'),
);
process.exit(allPass ? 0 : 1);
