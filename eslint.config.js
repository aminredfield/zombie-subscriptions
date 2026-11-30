import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import globals from 'globals';
import { NETWORK_BAN_ENTRIES } from './eslint/network-ban.js';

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
