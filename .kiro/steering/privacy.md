---
inclusion: always
---

# Privacy — Zombie Subscriptions

These rules apply to every change. Violations must be caught by a lint rule or a test before the PR merges.

---

## No network requests at runtime

The app makes zero network requests after the page loads. The following are banned inside `src/`:

- `fetch()`
- `XMLHttpRequest`
- `WebSocket`
- `EventSource`
- `navigator.sendBeacon()`
- External `<img>`, `<script>`, or `<link>` tags whose `src`/`href` is not a same-origin relative path.

The production CSP (`connect-src 'none'`) would block any outbound request on the live site. Treat a lint or test failure here as a privacy breach, not a style nit.

---

## Bundled data, not fetched data

The demo statement and cancel recipes are imported at build time, not loaded at runtime:

```ts
import demoCsv from './fixtures/demo-statement.SYNTHETIC.csv?raw';
```

Never use `fetch('/fixtures/...')` or any equivalent. `connect-src 'none'` would block it in production, and it would leak data intent.

---

## Statement data stays in the tab

Statement contents must never be:

- Logged to the console (no `console.log(transaction)` or similar).
- Written to `localStorage`, `sessionStorage`, or `IndexedDB`.
- Sent anywhere over the network (covered above).

The only way statement-derived data leaves the tab is when the user explicitly triggers a download: a cancellation letter, a `.ics` reminder, or the end-of-hunt report.

---

## Synthetic fixtures

Every CSV fixture committed to the repository must:

1. Have `SYNTHETIC` in the file name (e.g. `demo-statement.SYNTHETIC.csv`).
2. Have `# SYNTHETIC — all data is fictional` as the first line of the file.
3. Use only fictional brand names. No real company names, trademarks, or logos anywhere in fixtures, the UI, screenshots, or the demo.

---

## Honest wording

The app must never claim knowledge it does not have from a bank statement:

| Claim | Rule |
|---|---|
| Usage | Never. The statement has no usage signal. |
| Fraud | Never. Use "Unknown recurring charge — check it." for Ghosts. |
| Trial end dates | Never from the statement. Traps come from pasted email or manual entry only. |
| Price rise in a foreign currency | A Vampire requires the price rise in the **original transaction currency**. If the statement only carries amounts converted to the card currency, show: "Amount changed — may be currency conversion" and do **not** classify it as a Vampire. |

---

## No third-party trademarks or logos

No real brand names, service logos, or trademarked terms may appear in the UI, fixtures, screenshots, the demo CSV, or any committed document. Use fictional brand names throughout.
