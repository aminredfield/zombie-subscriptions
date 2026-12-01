import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import { NETWORK_BAN_ENTRIES, STORAGE_BAN_ENTRIES } from './eslint/network-ban.js';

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
      // Selectors live in eslint/network-ban.js (single source of truth).
      // Storage and URL writes are banned too (eslint/network-ban.js).
      'no-restricted-syntax': ['error', ...NETWORK_BAN_ENTRIES, ...STORAGE_BAN_ENTRIES],
      // Statement contents must never be logged.
      'no-console': 'error',
    },
  },
  {
    // Tests may name the storage globals to prove the app never touches them;
    // the network ban still applies.
    files: ['src/**/*.test.ts', 'src/**/*.test.tsx', 'src/**/__tests__/**/*.ts', 'src/**/__tests__/**/*.tsx'],
    rules: {
      'no-restricted-syntax': ['error', ...NETWORK_BAN_ENTRIES],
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
