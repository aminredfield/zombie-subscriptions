#!/usr/bin/env node
/**
 * pre-commit-check.mjs
 *
 * Runs the same checks as the pre-commit-check Kiro hook.
 * Can also be invoked directly: node scripts/pre-commit-check.mjs
 *
 * As a UserPromptSubmit hook, Kiro ignores `matcher` and runs this script on
 * every prompt, passing JSON on stdin. The guard below skips (exit 0, one
 * line) unless the prompt text contains "pre-commit check". With no stdin
 * (direct run), the guard is bypassed and the checks always run.
 */
import { execSync } from 'node:child_process';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stdin } from 'node:process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const cwd = join(__dirname, '..');

// ── Hook guard ────────────────────────────────────────────────────────────────
const TRIGGER = /pre[\s_-]?commit[\s_-]?check/i;
const PROMPT_KEYS = ['prompt', 'user_prompt', 'userPrompt', 'message', 'text', 'input'];

/** Read stdin without hanging: resolves '' on a TTY or after a short idle timeout. */
function readStdin(timeoutMs = 300) {
  if (stdin.isTTY) return Promise.resolve('');
  return new Promise((resolve) => {
    let data = '';
    const done = () => {
      clearTimeout(timer);
      stdin.destroy();
      resolve(data);
    };
    const timer = setTimeout(done, timeoutMs);
    stdin.setEncoding('utf8');
    stdin.on('data', (chunk) => {
      data += chunk;
    });
    stdin.on('end', done);
    stdin.on('error', done);
  });
}

/** All string values in a parsed JSON value. */
function collectStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === 'object') {
    Object.values(value).forEach((v) => collectStrings(v, out));
  }
  return out;
}

/**
 * Extract the prompt text from the hook payload. Prefers known prompt keys so
 * unrelated context strings (paths, hook names) cannot trigger a run; falls
 * back to all string values only when no known key is present.
 */
function promptTextOf(raw) {
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return raw; // not JSON: treat the whole payload as the prompt
  }
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const known = PROMPT_KEYS.filter((k) => typeof parsed[k] === 'string').map((k) => parsed[k]);
    if (known.length > 0) return known.join('\n');
  }
  return collectStrings(parsed).join('\n');
}

const hookInput = (await readStdin()).trim();
if (hookInput && !TRIGGER.test(promptTextOf(hookInput))) {
  console.log('pre-commit-check: skipped (prompt does not contain "pre-commit check").');
  process.exit(0);
}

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

// ── 3b. Staged PDF and spreadsheet statements must be synthetic ───────────────
// Binary files have no readable first line, so the name must say SYNTHETIC.
const STATEMENT_BINARY = /\.(pdf|xlsx|xlsm|xls|ods)$/i;
try {
  const staged = run('git diff --cached --name-only').trim().split('\n').filter(Boolean);
  const unmarked = staged.filter((f) => STATEMENT_BINARY.test(f) && !basename(f).includes('SYNTHETIC'));
  if (unmarked.length > 0) fail('staged PDF/spreadsheet missing SYNTHETIC in filename', unmarked.join(', '));
  else pass('staged PDF and spreadsheet files are synthetic (or none staged)');
} catch (e) {
  fail('git staged PDF/spreadsheet check', String(e instanceof Error ? e.message : e).slice(0, 120));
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
    if (STATEMENT_BINARY.test(f)) continue; // binary: covered by check 3b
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
