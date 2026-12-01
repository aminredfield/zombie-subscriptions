/**
 * Proves the ESLint privacy rules fire for web storage, IndexedDB and URL
 * writes. Code strings are linted in memory; nothing here touches storage.
 */
import { describe, it, expect } from 'vitest';
import { Linter } from 'eslint';
import { STORAGE_BAN_ENTRIES } from '../../eslint/network-ban.js';

const ENTRIES = STORAGE_BAN_ENTRIES as Array<{ selector: string; message: string }>;

function lint(code: string): string[] {
  const linter = new Linter({ configType: 'flat' });
  return linter
    .verify(code, [{ rules: { 'no-restricted-syntax': ['error', ...ENTRIES], 'no-console': 'error' } }])
    .map((m) => m.message);
}

describe('storage and URL ban', () => {
  it('bans localStorage', () => {
    expect(lint("localStorage.setItem('a', 'b');").some((m) => m.includes('localStorage'))).toBe(true);
  });
  it('bans window.localStorage', () => {
    expect(lint("window.localStorage.getItem('a');").some((m) => m.includes('localStorage'))).toBe(true);
  });
  it('bans sessionStorage', () => {
    expect(lint("sessionStorage.clear();").some((m) => m.includes('sessionStorage'))).toBe(true);
  });
  it('bans indexedDB', () => {
    expect(lint("indexedDB.open('db');").some((m) => m.includes('indexedDB'))).toBe(true);
  });
  it('bans history.pushState', () => {
    expect(lint("history.pushState({}, '', '/x');").some((m) => m.includes('pushState'))).toBe(true);
  });
  it('bans history.replaceState', () => {
    expect(lint("window.history.replaceState({}, '', '/x');").some((m) => m.includes('replaceState'))).toBe(true);
  });
  it('bans writing to location.hash', () => {
    expect(lint("location.hash = 'x';").some((m) => m.includes('location'))).toBe(true);
  });
  it('bans console calls', () => {
    expect(lint("console.log('x');").length).toBeGreaterThan(0);
  });
  it('allows ordinary code', () => {
    expect(lint('const a = 1 + 1;')).toEqual([]);
  });
});
