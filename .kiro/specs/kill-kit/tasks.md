# Tasks — Kill Kit

- [x] Task 1 — Date and slug helpers (billing day, countdown, ordinal)
- [x] Task 2 — `createTrap`: interval and past-date rejection
- [x] Task 3 — `.ics` builder
- [x] Task 4 — Trap store, signup-email guess and form logic
- [x] Task 5 — Recipes and kit plan
- [x] Task 6 — Cancellation and dispute letters
- [x] Task 7 — Monster model: name, Trap type, key weapon; store merges traps
- [x] Task 8 — Report text
- [x] Task 9 — Download and clipboard helpers
- [x] Task 10 — KillKit UI (fills the slot)
- [x] Task 11 — Add-a-trap dialog and the Trap grave
- [x] Task 12 — Report download button
- [x] Task 13 — UI fixes: billing day, raw Ghost name, Ghost question, Zombie heading, responsive chart
- [x] Task 14 — Update existing tests and steering
- [x] Task 15 — Playwright: kit, trap, Ghost, Doppelganger, report, axe
- [x] Task 16 — Full verification

---

## Task 1 — Helpers
`utils/date.ts`: `ordinal`, `billingDay`, `todayIso`, `daysUntil`, `formatCountdown`, `addDaysIso`. `utils/slug.ts`.
**Done when**: unit tests cover each, including month ends, leap day, 11th/12th/13th.

## Task 2 — createTrap
`TrapValidationError` with a field; interval required; past dates and non-existent dates rejected; today allowed; `today` injectable.
**Done when**: tests cover every field error.

## Task 3 — .ics
`traps/exportIcs.ts`.
**Done when**: tests check structure, CRLF, escaping, folding at 75 octets (including multi-byte text), the alarm and a final CRLF.

## Task 4 — Trap logic
`trapStore.ts`, `parseSignupEmail.ts`, `trapForm.ts`.
**Done when**: price parsing, suggestion pre-fill, form errors and the store are tested.

## Task 5 — Recipes and plan
`killkit/types.ts`, `recipes.ts`, `kitPlan.ts`.
**Done when**: every demo brand has a recipe, URLs are `.example`, generic fallback and per-type plans are tested.

## Task 6 — Letters
`letterTemplate.ts`, `disputeTemplate.ts`.
**Done when**: content, placeholders, last-4 validation and "no law, no promises" are tested.

## Task 7 — Monster model
`Monster.name`, `Monster.trap`, `Trap` type, `key` weapon; store adds traps and clears them on reset.
**Done when**: a killed trap adds price × 12 (or × 1) to Saved, per currency.

## Task 8 — Report text
`monsters/reportText.ts`.
**Done when**: counts, per-currency totals and "no statement rows" are tested against the demo.

## Task 9 — Helpers
`ui/common/download.ts`, `ui/killview/clipboard.ts`.
**Done when**: copy success, failure and missing clipboard are tested.

## Task 10 — KillKit UI
Replace the slot body.
**Done when**: component tests cover sections per type, link attributes, copy states and last-4 error.

## Task 11 — Trap UI
`ui/traps/AddTrapDialog.tsx`, Trap art and badge, key art, countdown on the grave, Trap dossier and Kill view.
**Done when**: the form pre-fills from an email without saving, validates, and adds.

## Task 12 — Report button
**Done when**: the download holds the report text.

## Task 13 — UI fixes
KK-8 to KK-12.

## Task 14 — Existing tests and steering
Update tests broken by the new copy; update `structure.md`.

## Task 15 — Playwright
`e2e/killkit.spec.ts` plus axe on new screens.

## Task 16 — Verification
lint, unit, build, CSP check, `tsc -p tsconfig.test.json --noEmit`, e2e.
