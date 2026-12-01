# Requirements — Hunt UI

## Overview

The interactive hunt: landing, parsing walk, parser questions, graveyard, dossier, interrogation, kill and end-of-hunt report. It consumes `parseCsv` (src/parser) and `detectAll` (src/detection) without changing them. Cancel recipes, letters, `.ics` and Trap entry belong to the next spec (kill-kit); this spec leaves a marked empty slot for them.

Everything runs in the tab. No network requests, no `localStorage` / `sessionStorage` / `IndexedDB`, nothing in the URL.

---

## FR-1 — Landing

1. The landing screen SHALL show a drop zone labelled "Drop your statement here" and a real `<input type="file">` that keyboard users can reach and activate.
2. It SHALL show a visually prominent button "Try the haunted demo statement". The demo CSV SHALL be bundled with `?raw` and never fetched.
3. It SHALL show "Nothing leaves your browser" as a button that opens a short dialog explaining `connect-src 'none'` and how to verify it in DevTools.
4. WHEN a file is chosen or dropped, the app SHALL accept `.csv` and `.txt` up to 5 MB and read it with `File.text()`.
5. WHEN the file has another extension, exceeds 5 MB, is empty, cannot be read, or more than one file is dropped, the app SHALL show a clear message in a `role="alert"` region and stay on the landing screen.
6. Statement text SHALL be kept in memory only and dropped as soon as parsing succeeds.

## FR-2 — Parsing walk

1. WHEN parsing succeeds, the app SHALL show a hound with a lantern walking along a row of graves. This is the only progress indicator.
2. The walk SHALL last a short minimum time and offer a "Skip" button.
3. WHEN `prefers-reduced-motion: reduce` applies, the hound SHALL be a static illustration, nothing SHALL animate, and the walk SHALL not delay the flow.

## FR-3 — Parser questions

The parser never guesses; each question is a dialog with focus trap and Cancel.

1. `NeedsColumnMapping`: one role `<select>` per header cell, prefilled from `hints`. Date, Description and at least one of Amount / Money out / Money in are required. A role may be used once. Errors appear in a `role="alert"` region and on the select (`aria-invalid`).
2. `NeedsDateFormatChoice`: the example date read both ways as two radio options; an answer is required.
3. `NeedsSignChoice`: the example row and the question "Are these amounts money spent?" with Yes / No.
4. Answers accumulate into `parseCsv` options (`columnMap`, `dateFormat`, `amountSign`) and the parse re-runs, until it succeeds or the user cancels.
5. WHEN the parse reports row errors, the graveyard SHALL show "N rows skipped" with an expandable list of line number and reason. Row text is never shown.

## FR-4 — Graveyard

1. The app SHALL run `detectAll` on the transactions and show one grave per `RecurringCharge`. Graves rise one at a time (all at once with reduced motion).
2. A tombstone SHALL show the service name, the amount per period, "eats $X / year", and a badge per monster type (icon plus text, never colour alone).
3. A charge with no data-derived type is "Dormant": type unknown until the user answers.
4. Tamed monsters SHALL move to a "Tamed" pen; killed monsters to "Laid to rest".
5. WHEN no recurring charge is found, an empty state SHALL explain what was looked for and offer to start over.

## FR-5 — Dossier

1. Clicking or activating a grave SHALL open a dialog (focus trap, Esc closes, focus returns to the grave).
2. Each monster type SHALL be explained in plain words from its data:
   - Vampire: from → to, percent, date span, and an SVG price chart with a text alternative.
   - Doppelganger: the linked groups, or the double-charge dates.
   - Ghost: "Unknown recurring charge — check it." and the raw descriptor(s). The word "fraud" is never used.
3. WHEN `amountNote` is present, the dossier SHALL show it.
4. The dossier SHALL list every charge with its date, and the related refunds.
5. The app SHALL NOT claim usage, fraud or trial end dates.

## FR-6 — Interrogation

1. The dossier asks "Do you still use it?".
2. Yes → the monster is tamed and moves to the Tamed pen. It is never counted as saved.
3. No → it becomes a Zombie (added to its types) and a Kill button appears.
4. Taming can be undone; a tamed or zombie monster can change its answer until it is killed.

## FR-7 — Kill

1. The Kill view SHALL show the weapon: stake = Vampire, salt = Ghost, mirror = Doppelganger, silver = Zombie. WHEN several types apply, the data-derived type wins over Zombie, in the order Vampire, Doppelganger, Ghost.
2. It SHALL contain a clearly marked empty slot for the kill kit (next spec).
3. "I cancelled it" SHALL crumble the monster to dust and add the charge's `annualCost` to "Saved per year".
4. The last kill SHALL be undoable.

## FR-8 — End of hunt

The report SHALL show monsters killed, saved per year, tamed count, and a trophy per killed monster. From the report the user can return to the graveyard or start over.

## FR-9 — State and money

1. Hunt state SHALL be a Preact-signals store with an explicit state machine per charge: `dormant → tamed | zombie`, `zombie → killed`, `tamed → zombie`, `zombie → tamed`, with undo for tame and kill. Transitions SHALL be pure functions.
2. No persistence of any kind.
3. Money SHALL be integer minor units, formatted with `Intl.NumberFormat` and the charge's currency (a plain number when the currency is empty).
4. Different currencies SHALL never be added together: "Saved per year" is a per-currency list, for example "$155.88 · €101.88".

## FR-10 — Look and CSP

1. Night graveyard with original hand-made inline SVG art: graves, hound, lantern, one look per monster type, weapons, dust, trophy.
2. No external fonts, images, scripts or CDNs. No inline `<style>` and no `style` attribute strings. CSS files and custom properties only (`style-src 'self'`).

## FR-11 — Accessibility

1. Everything works with Tab, Enter, Space and Esc, with a visible focus ring and a sensible order.
2. Graves and icon buttons have clear accessible names; the Saved counter is a polite live region.
3. WCAG AA contrast on the dark background.
4. At 375 px viewport width the document has no horizontal scroll.
5. `prefers-reduced-motion` replaces animated transitions with instant state changes.

---

## Test requirements

| Id | Requirement |
|---|---|
| T-1 | Unit tests: store transitions (valid, invalid, undo, stale undo), per-currency saved counter, money formatting. |
| T-2 | Component tests (`@testing-library/preact`): parser dialogs, dossier, modal focus behaviour. |
| T-3 | Playwright: demo → dossier → "No" → Kill → "I cancelled it" → the counter increases. |
| T-4 | Playwright: the same flow using only the keyboard. |
| T-5 | Playwright: at 375 px the document width equals the viewport width. |
| T-6 | Playwright: the flow passes with `reducedMotion: 'reduce'`. |
| T-7 | Playwright: any `securitypolicyviolation` event or console error fails the test. |
| T-8 | `@axe-core/playwright`: no serious or critical violations on landing, graveyard and dossier. |

## Out of scope

Cancel recipes, cancellation and dispute letters, `.ics` export, Trap entry, report download, persistence between sessions.
