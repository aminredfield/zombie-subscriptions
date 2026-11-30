/**
 * Proves that the ESLint privacy rule fires for every banned network pattern,
 * including window.X / globalThis.X / self.X variants.
 *
 * We lint synthetic code strings in-memory — no banned call ever appears
 * in a real source file committed to src/.
 *
 * We instantiate ESLint with only the no-restricted-syntax rule so the test
 * does not require a tsconfig or a real project structure.
 */
import { describe, it, expect } from 'vitest';
import { Linter } from 'eslint';

// The same selectors used in eslint.config.js
const RESTRICTED: { selector: string; message: string }[] = [
  {
    selector: "CallExpression[callee.name='fetch']",
    message: 'fetch() is banned',
  },
  {
    selector:
      "CallExpression[callee.type='MemberExpression'][callee.property.name='fetch']",
    message: 'fetch() is banned (window/globalThis/self.fetch)',
  },
  {
    selector: "NewExpression[callee.name='XMLHttpRequest']",
    message: 'XMLHttpRequest is banned',
  },
  {
    selector:
      "NewExpression[callee.type='MemberExpression'][callee.property.name='XMLHttpRequest']",
    message: 'XMLHttpRequest is banned (window.XMLHttpRequest)',
  },
  {
    selector: "NewExpression[callee.name='WebSocket']",
    message: 'WebSocket is banned',
  },
  {
    selector:
      "NewExpression[callee.type='MemberExpression'][callee.property.name='WebSocket']",
    message: 'WebSocket is banned (window.WebSocket)',
  },
  {
    selector: "NewExpression[callee.name='EventSource']",
    message: 'EventSource is banned',
  },
  {
    selector:
      "NewExpression[callee.type='MemberExpression'][callee.property.name='EventSource']",
    message: 'EventSource is banned (window.EventSource)',
  },
  {
    selector:
      "CallExpression[callee.object.name='navigator'][callee.property.name='sendBeacon']",
    message: 'navigator.sendBeacon() is banned',
  },
];

function lintCode(code: string): string[] {
  const linter = new Linter({ configType: 'flat' });
  const messages = linter.verify(code, [
    {
      rules: {
        'no-restricted-syntax': ['error', ...RESTRICTED],
      },
    },
  ]);
  return messages.map((m) => m.message);
}

describe('no-network ESLint rule', () => {
  it('bans bare fetch()', () => {
    const msgs = lintCode(`fetch('/api/data');`);
    expect(msgs.some((m) => m.includes('fetch()'))).toBe(true);
  });

  it('bans window.fetch()', () => {
    const msgs = lintCode(`window.fetch('/api/data');`);
    expect(msgs.some((m) => m.includes('fetch()'))).toBe(true);
  });

  it('bans globalThis.fetch()', () => {
    const msgs = lintCode(`globalThis.fetch('/api/data');`);
    expect(msgs.some((m) => m.includes('fetch()'))).toBe(true);
  });

  it('bans self.fetch()', () => {
    const msgs = lintCode(`self.fetch('/api/data');`);
    expect(msgs.some((m) => m.includes('fetch()'))).toBe(true);
  });

  it('bans new XMLHttpRequest()', () => {
    const msgs = lintCode(`const x = new XMLHttpRequest();`);
    expect(msgs.some((m) => m.includes('XMLHttpRequest'))).toBe(true);
  });

  it('bans new window.XMLHttpRequest()', () => {
    const msgs = lintCode(`const x = new window.XMLHttpRequest();`);
    expect(msgs.some((m) => m.includes('XMLHttpRequest'))).toBe(true);
  });

  it('bans new WebSocket()', () => {
    const msgs = lintCode(`const ws = new WebSocket('wss://example.com');`);
    expect(msgs.some((m) => m.includes('WebSocket'))).toBe(true);
  });

  it('bans new window.WebSocket()', () => {
    const msgs = lintCode(`const ws = new window.WebSocket('wss://example.com');`);
    expect(msgs.some((m) => m.includes('WebSocket'))).toBe(true);
  });

  it('bans new EventSource()', () => {
    const msgs = lintCode(`const es = new EventSource('/stream');`);
    expect(msgs.some((m) => m.includes('EventSource'))).toBe(true);
  });

  it('bans navigator.sendBeacon()', () => {
    const msgs = lintCode(`navigator.sendBeacon('/track', 'data');`);
    expect(msgs.some((m) => m.includes('sendBeacon'))).toBe(true);
  });
});
