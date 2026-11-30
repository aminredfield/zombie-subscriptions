import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: import.meta.dirname,
      },
      globals: {
        ...globals.browser,
      },
    },
    rules: {
      // Privacy rule: no runtime network calls anywhere in src/
      // Covers bare names AND window.X / globalThis.X / self.X forms.
      'no-restricted-syntax': [
        'error',
        // ── fetch ────────────────────────────────────────────────────────────
        {
          selector: "CallExpression[callee.name='fetch']",
          message: 'fetch() is banned — bundle data at build time (privacy rule).',
        },
        {
          selector:
            "CallExpression[callee.type='MemberExpression'][callee.property.name='fetch']",
          message:
            'fetch() is banned (window/globalThis/self.fetch) — bundle data at build time (privacy rule).',
        },
        // ── XMLHttpRequest ───────────────────────────────────────────────────
        {
          selector: "NewExpression[callee.name='XMLHttpRequest']",
          message: 'XMLHttpRequest is banned — bundle data at build time (privacy rule).',
        },
        {
          selector:
            "NewExpression[callee.type='MemberExpression'][callee.property.name='XMLHttpRequest']",
          message:
            'XMLHttpRequest is banned (window.XMLHttpRequest) — bundle data at build time (privacy rule).',
        },
        // ── WebSocket ────────────────────────────────────────────────────────
        {
          selector: "NewExpression[callee.name='WebSocket']",
          message: 'WebSocket is banned — no runtime network connections allowed (privacy rule).',
        },
        {
          selector:
            "NewExpression[callee.type='MemberExpression'][callee.property.name='WebSocket']",
          message:
            'WebSocket is banned (window.WebSocket) — no runtime network connections allowed (privacy rule).',
        },
        // ── EventSource ──────────────────────────────────────────────────────
        {
          selector: "NewExpression[callee.name='EventSource']",
          message: 'EventSource is banned — no runtime network connections allowed (privacy rule).',
        },
        {
          selector:
            "NewExpression[callee.type='MemberExpression'][callee.property.name='EventSource']",
          message:
            'EventSource is banned (window.EventSource) — no runtime network connections allowed (privacy rule).',
        },
        // ── navigator.sendBeacon ─────────────────────────────────────────────
        {
          selector:
            "CallExpression[callee.object.name='navigator'][callee.property.name='sendBeacon']",
          message:
            'navigator.sendBeacon() is banned — no data may be sent off-device (privacy rule).',
        },
      ],
    },
  },
  {
    // Test files run under Node — use the test tsconfig so Node types resolve
    files: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'src/**/__tests__/**/*.ts', 'src/**/__tests__/**/*.tsx'],
    languageOptions: {
      parserOptions: {
        project: './tsconfig.test.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // Relax type-checked rules for config files that run outside the src/ TS project
    files: ['vite.config.ts', 'vitest.config.ts', 'playwright.config.ts', 'eslint.config.js'],
    ...tseslint.configs.disableTypeChecked,
  },
  {
    ignores: ['dist/**', 'coverage/**', 'playwright-report/**', 'test-results/**'],
  },
);
