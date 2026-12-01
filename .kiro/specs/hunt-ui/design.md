# Design — Hunt UI

## Layout

```
src/
├── monsters/                    # runtime state, no UI imports
│   ├── Monster.ts               # Monster, HuntState, DisplayType, weaponFor
│   ├── huntMachine.ts           # pure transitions + reducer + undo
│   ├── savedCounter.ts          # per-currency "Saved per year"
│   ├── monsterStore.ts          # signals: charges, hunt snapshot, computed monsters
│   └── parseSession.ts          # phases, parse options accumulation, questions
├── utils/
│   ├── currency.ts              # formatMoney, formatPerPeriod
│   └── date.ts                  # formatDisplayDate (no date library)
├── styles/  tokens.css  reset.css  animations.css
└── ui/
    ├── App.tsx  App.css         # routes by phase, one <h1>
    ├── uiState.ts               # open dossier, dossier view, privacy dialog
    ├── common/   Modal.tsx Modal.css  motion.ts  useFocusOnMount.ts
    ├── art/      HoundArt GraveArt MonsterArt WeaponArt TrophyArt (inline SVG)
    ├── landing/  Landing PrivacyDialog fileIntake demo
    ├── parserDialogs/  ParserQuestion ColumnMappingDialog DateFormatDialog SignChoiceDialog columnMapping
    ├── graveyard/ Graveyard GraveRow HoundAnimation Hud SkippedRows
    ├── dossier/  Dossier MonsterExplain Interrogation PriceChart ChargeList priceSeries
    ├── killview/ KillView KillKitSlot
    └── report/   Report
```

One `.css` per component. Colours, spacing and type scale live in `tokens.css`.

## State machine (`huntMachine.ts`)

```
HuntState = 'dormant' | 'tamed' | 'zombie' | 'killed'

tame:    dormant → tamed,  zombie → tamed
zombify: dormant → zombie, tamed  → zombie
kill:    zombie  → killed
```

`HuntSnapshot = { states, undo }`. `huntReducer(snapshot, action)` is pure and returns the same object for an invalid action. Actions: `tame`, `zombify`, `kill`, `undo`, `reset`.

`tame` and `kill` push `{ id, kind, from, to }` on the undo stack. `undo` reverts the latest record whose `to` still equals the charge's current state; stale records above it are dropped. `zombify` is not on the stack: the user changes their mind with the other answer button.

## Monster model (`Monster.ts`)

`Monster = { id, types, charge, state }`. `types` is the data-derived list (priority Vampire, Doppelganger, Ghost) plus `'Zombie'` when the state is `zombie` or `killed`. Zombie is never detected from data.

`weaponFor(types)`: first data-derived type wins (Vampire → stake, Doppelganger → mirror, Ghost → salt); Zombie only → silver.

## Money

`formatMoney(minor, currency)` uses `Intl.NumberFormat('en-US', { style: 'currency' })` on `minor / 100`. Empty currency → plain number with two decimals. An invalid code falls back to "12.99 XYZ" instead of throwing. `savedPerYear(monsters)` sums `annualCost` of killed monsters per currency, sorted by currency code (empty last). Tamed, zombie and dormant monsters are never counted.

## Parse session (`parseSession.ts`)

Phases: `landing → parsing → hunt → report`, plus `questions`.

- `beginSession(text)` stores the text in memory and runs `parseCsv`.
- `ParseSuccess`: `detectAll` → `startHunt`, text dropped, phase `parsing` (the walk). The walk calls `finishParsing()` after the minimum time or on Skip.
- A question result: phase `questions`; `answerQuestion(patch)` merges into the options and re-runs.
- `resetSession()` clears everything.

## Rising graves

`Graveyard` reveals graves with an interval (about 140 ms each); with reduced motion all are revealed at once. Not-yet-risen graves are decorative mounds. This avoids per-element `style` delays (CSP).

## Dialogs (`Modal.tsx`)

`role="dialog"`, `aria-modal`, labelled by its title. Focus moves into the dialog, Tab and Shift+Tab cycle inside it, Esc and backdrop click close it, body scroll is locked with a class, and focus returns to the opener (or to the element returned by `returnFocus`, used when the grave was re-created in another section).

## Art and CSP

All art is inline SVG using presentation attributes (`fill`, `stroke`) and CSS classes. No `style` attributes, no `<style>` elements, no external images. Decorative art is `aria-hidden`; informative art has `role="img"` and a label.

## Motion

`animations.css` defines keyframes and animation classes only inside `@media (prefers-reduced-motion: no-preference)`. `reducedMotion` (a signal in `common/motion.ts`) also drives the JS timers (walk length, grave reveal).

## Accessibility notes

- One `<h1>` ("Zombie Subscriptions"); screens use `<h2>`.
- Screen headings take focus on mount so screen reader users hear the change.
- The Saved counter is `role="status"` / `aria-live="polite"`.
- Grave buttons have an explicit `aria-label` that starts with the visible name.
- Colour is never the only signal: every badge has an icon and text.

## Kill-kit slot

`killview/KillKitSlot.tsx` renders a marked placeholder. The next spec replaces its body with recipes, letters and `.ics`.
