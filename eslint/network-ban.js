/**
 * network-ban.js
 *
 * Single source of truth for the no-restricted-syntax entries that ban
 * runtime network calls. Imported by both eslint.config.js and the
 * unit test so a change to the selectors is automatically tested.
 *
 * Plain CJS-compatible ES module — no TypeScript, no build step needed.
 */

/** @type {Array<{selector: string, message: string}>} */
export const NETWORK_BAN_ENTRIES = [
  // ── fetch ──────────────────────────────────────────────────────────────────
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
  // ── XMLHttpRequest ─────────────────────────────────────────────────────────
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
  // ── WebSocket ──────────────────────────────────────────────────────────────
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
  // ── EventSource ────────────────────────────────────────────────────────────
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
  // ── navigator.sendBeacon ───────────────────────────────────────────────────
  {
    selector:
      "CallExpression[callee.object.name='navigator'][callee.property.name='sendBeacon']",
    message:
      'navigator.sendBeacon() is banned — no data may be sent off-device (privacy rule).',
  },
];

/**
 * Statement data stays in memory: no web storage, no IndexedDB, and nothing
 * written to the URL. Applied to production source; tests may name these
 * globals to prove they are never used.
 *
 * @type {Array<{selector: string, message: string}>}
 */
export const STORAGE_BAN_ENTRIES = [
  {
    selector: "Identifier[name='localStorage']",
    message: 'localStorage is banned — statement data lives in memory only (privacy rule).',
  },
  {
    selector: "Identifier[name='sessionStorage']",
    message: 'sessionStorage is banned — statement data lives in memory only (privacy rule).',
  },
  {
    selector: "Identifier[name='indexedDB']",
    message: 'indexedDB is banned — statement data lives in memory only (privacy rule).',
  },
  {
    selector: 'CallExpression[callee.property.name=/^(pushState|replaceState)$/]',
    message: 'history.pushState/replaceState are banned — nothing may be written to the URL (privacy rule).',
  },
  {
    selector:
      "AssignmentExpression[left.object.name='location'][left.property.name=/^(hash|search|href)$/]",
    message: 'Writing to location is banned — nothing may be written to the URL (privacy rule).',
  },
];
