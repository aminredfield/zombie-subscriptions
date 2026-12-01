# Tasks — Hunt UI

- [x] Task 1 — Foundations: styles, lint guards, test setup
- [x] Task 2 — Money and date utilities
- [x] Task 3 — Monster model and hunt state machine
- [x] Task 4 — Saved counter and monster store
- [x] Task 5 — Parse session
- [x] Task 6 — Common UI: Modal, motion, focus hook, art
- [x] Task 7 — Landing, file intake, privacy dialog
- [x] Task 8 — Parsing walk and App routing
- [x] Task 9 — Parser question dialogs
- [x] Task 10 — Graveyard, graves, HUD, skipped rows
- [x] Task 11 — Dossier, interrogation, price chart
- [x] Task 12 — Kill view and kill-kit slot
- [x] Task 13 — End-of-hunt report
- [x] Task 14 — Component tests
- [x] Task 15 — Playwright e2e and axe
- [x] Task 16 — Steering update and full verification

---

## Task 1 — Foundations

`styles/tokens.css`, `reset.css`, `animations.css`. ESLint: `no-console`, ban `localStorage` / `sessionStorage` / `indexedDB` / `history.pushState` / `history.replaceState` in non-test source. Vitest setup file runs `cleanup` after each test.

**Done when**: lint passes and the rules are proved by a test.

## Task 2 — Utilities

`utils/currency.ts` (`formatMoney`, `formatPerPeriod`) and `utils/date.ts` (`formatDisplayDate`).

**Done when**: unit tests cover USD, EUR, empty currency, invalid code, negative input, invalid date.

## Task 3 — Monster model and machine

`monsters/Monster.ts`, `monsters/huntMachine.ts`.

**Done when**: unit tests cover every valid and invalid transition, undo, stale undo, reset and weapon choice.

## Task 4 — Saved counter and store

`monsters/savedCounter.ts`, `monsters/monsterStore.ts`.

**Done when**: unit tests cover per-currency sums, tamed/zombie/dormant never counted, undo lowering the counter, formatting.

## Task 5 — Parse session

`monsters/parseSession.ts`.

**Done when**: tests cover the demo flow, each parser question and answer accumulation, row errors, text dropped after success, and no storage access.

## Task 6 — Common UI

`ui/common/Modal.tsx`, `motion.ts`, `useFocusOnMount.ts`, `ui/art/*`.

**Done when**: Modal tests cover focus move, trap, Esc, backdrop and focus return.

## Task 7 — Landing

`ui/landing/*`.

**Done when**: file intake tests cover extension, size, empty, read error and multiple files; demo is bundled with `?raw`.

## Task 8 — Parsing walk and App

`HoundAnimation`, `App.tsx`.

**Done when**: the walk resolves after the minimum time or Skip, and immediately with reduced motion.

## Task 9 — Parser dialogs

`ui/parserDialogs/*`.

**Done when**: component tests cover prefill, required-role validation, duplicate roles, date choice, sign choice and answers reaching the session.

## Task 10 — Graveyard

`ui/graveyard/*`.

**Done when**: graves show name, per-period amount, annual cost and badges; sections Tamed and Laid to rest work; the empty state shows.

## Task 11 — Dossier

`ui/dossier/*`.

**Done when**: component tests cover Vampire chart, Doppelganger links and double-charge dates, Ghost wording (no "fraud"), conversion note, charge list, refunds and the interrogation.

## Task 12 — Kill view

`ui/killview/*` with the marked kill-kit slot.

**Done when**: the right weapon shows for each type, "I cancelled it" raises the counter, and undo lowers it.

## Task 13 — Report

`ui/report/*`.

**Done when**: killed count, per-currency saved list, tamed count and trophies render.

## Task 14 — Component tests

Parser dialogs, dossier, modal (see tasks 6, 9, 11).

## Task 15 — Playwright

`e2e/hunt.spec.ts`, `e2e/a11y.spec.ts`, `e2e/guard.ts`.

**Done when**: mouse flow, keyboard flow, 375 px, reduced motion, CSP/console guard and axe checks pass.

## Task 16 — Steering and verification

Update `structure.md`; run lint, unit tests, build, CSP check, `tsc -p tsconfig.test.json --noEmit` and e2e.
