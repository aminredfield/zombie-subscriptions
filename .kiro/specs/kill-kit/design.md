# Design — Kill Kit

## Layout

```
src/
├── killkit/                    # static data and pure text builders; no monster state
│   ├── types.ts                # Recipe, FrictionTrap, KitPlan, LetterInput
│   ├── recipes.ts              # RECIPES map, findRecipe, generic fallback
│   ├── kitPlan.ts              # per-type steps (Ghost, Doppelganger, Vampire, Trap)
│   ├── letterTemplate.ts       # cancellation letter, last-4 validation, date format
│   └── disputeTemplate.ts      # dispute letter
├── traps/
│   ├── trapStore.ts            # signal of user-entered traps, trapToCharge
│   ├── parseSignupEmail.ts     # extractTrialFromEmail + a monthly/yearly guess
│   ├── trapForm.ts             # form values ↔ createTrap, price parsing
│   └── exportIcs.ts            # RFC 5545 builder
├── detection/trap.ts           # createTrap (+ interval, past-date check), extractTrialFromEmail
├── monsters/reportText.ts      # the .txt report
├── utils/{date,slug}.ts        # billingDay, countdown, ordinal, slug
└── ui/
    ├── common/download.ts      # Blob download (user pressed a button)
    ├── killview/               # KillKit, LetterBlock, clipboard, KillKitSlot (now renders the kit)
    └── traps/                  # AddTrapDialog
```

## Recipes

`RECIPES: ReadonlyMap<string, Recipe>` keyed by the lower-cased normalised merchant. `findRecipe(merchant)` returns the recipe or `genericRecipe(merchant)` (`generic: true`, `cancelUrl: null`). A test asserts every URL is `https://…​.example/…` and every demo brand has a recipe.

## Kit plan

`buildKitPlan({ charge, siblings, types, trap })` returns:

- `findOut` (Ghost only): heading "First, find out who is charging you" and steps that quote the amount, the latest date and the raw descriptor.
- `killNote`: Doppelganger series note (which billing day dies, twin stays), double-charge note, or the Trap trial note.
- `priceRiseNote` (Vampire): points at the price rise already written into the letter.
- `recipe`: found or generic; for a Trap an extra cancel-before-renewal friction trap names the trial end date.

## Letters

Both builders take `{ serviceName, today, userName?, last4?, priceRise? }` and return plain text with `[Your name]` style placeholders for anything missing. `validateLast4` accepts empty or exactly four digits. The Vampire paragraph states the price rise as figures from the statement; it makes no claim about consent. The dispute letter asks for a review, cites no law and promises nothing.

## Trap

`createTrap({ service, trialEndDate, price, currency, interval, today? })` validates with a `TrapValidationError` that carries the field. `today` is injectable for tests. A trap becomes a monster through `trapToCharge` (a synthetic `RecurringCharge` with no transactions): `monsters/` adds it to the monster list with `types: ['Trap']`, weapon `key`, and the same state machine (dormant → tamed | zombie → killed). Its annual cost is price × 12 or × 1, so the Saved counter needs no special case.

## .ics

`buildTrapIcs(trap, now)` writes one all-day `VEVENT` on the trial end date with `DTEND` the next day and a `VALARM` with `TRIGGER:-P2D`, so the reminder fires 2 days before the trial ends. `escapeText` handles `\`, `;`, `,` and newlines; `foldLine` folds at 75 octets without splitting a UTF-8 character; lines join with CRLF and the file ends with CRLF.

## UI

- `KillKit` shows, in order: Ghost find-out steps, the kill note, the Trap reminder button, cancel steps with the link, friction traps, then the letters (optional name, last 4, service name) with `LetterBlock` for each text.
- `LetterBlock`: read-only textarea (keyboard focusable, selectable), Copy, Download. Copy result is a `role="status"` line.
- Graves show the billing day; Ghost graves and dossiers show the raw descriptor (`Monster.name`).
- `Interrogation` swaps its copy for Ghost and Trap and shows the state as its heading.
- `PriceChart` measures its container and draws in real pixels, so text keeps its size.
- Download: `Blob` + `URL.createObjectURL` + a temporary anchor, only inside a click handler.

## Privacy

No `fetch`, no storage, no URL writes, no logging. Name and last 4 live in component state. The report holds counts, service names of killed monsters (a Ghost is listed as "an unrecognised charge") and per-currency totals; never a row.
