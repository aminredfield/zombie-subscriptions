#!/usr/bin/env node
/**
 * check-csp.mjs
 *
 * Reads dist/index.html and asserts that the production CSP meta tag
 * contains the required directives. Run after `npm run build`.
 *
 * Exit 0 → pass. Exit 1 → fail (prints what was found).
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const distHtml = resolve(__dirname, '..', 'dist', 'index.html');

let html;
try {
  html = readFileSync(distHtml, 'utf-8');
} catch {
  console.error(`ERROR: dist/index.html not found. Run "npm run build" first.`);
  process.exit(1);
}

const required = [
  "connect-src 'none'",
  "default-src 'self'",
];

let failed = false;
for (const directive of required) {
  if (!html.includes(directive)) {
    console.error(`FAIL: CSP is missing "${directive}"`);
    failed = true;
  }
}

if (failed) {
  const match = html.match(/Content-Security-Policy[^>]*content="([^"]+)"/i);
  console.error(`Found CSP: ${match ? match[1] : '(none)'}`);
  process.exit(1);
}

console.log('PASS: CSP contains all required directives.');
