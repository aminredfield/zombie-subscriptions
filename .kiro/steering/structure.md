# Structure — Zombie Subscriptions

```
zombie-subscriptions/
├── .github/
│   └── workflows/
│       └── deploy.yml          # lint → test → build → e2e → gh-pages deploy
│
├── .kiro/
│   └── steering/               # these files
│
├── e2e/                        # Playwright end-to-end tests
│   ├── hunt.spec.ts            # full hunt flow: upload → classify → kill
│   └── demo.spec.ts            # haunted demo button
│
├── public/
│   └── favicon.svg
│
├── src/
│   │
│   ├── parser/                 # CSV ingestion — no monster logic here
│   │   ├── detectDelimiter.ts  # sniff comma vs semicolon vs tab
│   │   ├── normaliseRow.ts     # date parsing, amount normalisation, currency
│   │   ├── parseCsv.ts         # entry point; returns Transaction[]
│   │   └── parseCsv.test.ts
│   │
│   ├── import/                 # PDF and Excel statements → a table → CSV text for parseCsv
│   │   ├── types.ts            # Grid, ImportedTable, NeedsDirectionChoice, NeedsSheetChoice, ImportOutcome
│   │   ├── headerRow.ts        # header row, header block (currency only, then dropped), column guess
│   │   ├── merchantKey.ts      # volatile tokens, MID/TID keys, direction phrases, "Card payment · merchant …1882"
│   │   ├── buildTable.ts       # grid → table (continuation rows, repeated headers), direction groups, CSV
│   │   ├── pdf/                # lazy chunk: pdf.js loader (worker asset, no eval/fonts/fetch), extract, reconstruct
│   │   └── xlsx/               # lazy chunk: fflate safe unzip (limits), cells (serial dates), DOMParser reader, sheet choice
│   │
│   ├── detection/              # pure functions; input: Transaction[]; output: Charge[]
│   │   ├── types.ts            # Transaction, RecurringCharge, MonsterType enum
│   │   ├── groupRecurring.ts   # cluster transactions into recurring charges
│   │   ├── detectZombie.ts     # placeholder until user answers interrogation
│   │   ├── detectVampire.ts    # price-creep detection (currency-aware)
│   │   ├── detectDoppelganger.ts
│   │   ├── detectGhost.ts      # undecodable descriptor heuristic
│   │   ├── detectAll.ts        # composes the above; returns Charge[]
│   │   └── detection.property.test.ts   # fast-check property tests
│   │
│   ├── monsters/               # domain model after classification
│   │   ├── Monster.ts          # Monster (id, types[], charge, state), weaponFor
│   │   ├── huntMachine.ts      # pure transitions + reducer + undo (dormant → tamed | zombie → killed)
│   │   ├── monsterStore.ts     # Preact signals store around the reducer
│   │   ├── savedCounter.ts     # Saved per year, one total per currency
│   │   ├── reportText.ts       # end-of-hunt .txt report (no statement rows)
│   │   └── parseSession.ts     # phases, parser questions, parse options, row errors
│   │
│   ├── killkit/                # cancel recipes and letter templates (static; no monster state)
│   │   ├── types.ts            # Recipe, FrictionTrap, LetterInput, KitPlan
│   │   ├── recipes.ts          # static map: normalised merchant → Recipe (.example URLs); generic fallback
│   │   ├── kitPlan.ts          # per-type notes: Ghost find-out steps, Doppelganger twin, Vampire rise, Trap dates
│   │   ├── letterTemplate.ts   # cancellation letter builder + last-4 validation
│   │   └── disputeTemplate.ts  # dispute letter builder (no law citations, no promises)
│   │
│   ├── traps/                  # Trap monster (email/manual entry path; never from the statement)
│   │   ├── parseSignupEmail.ts # wraps detection/trap.ts extractTrialFromEmail + interval guess
│   │   ├── trapForm.ts         # "Add a trap" form values → createTrap, field errors
│   │   ├── trapStore.ts        # Preact signals store for user-entered traps; trapToCharge
│   │   └── exportIcs.ts        # RFC 5545 .ics reminder (alarm 2 days before the trial ends)
│   │
│   ├── ui/                     # Preact components
│   │   ├── App.tsx             # root; routes by phase; the only <h1>
│   │   ├── uiState.ts          # which dialog is open (dossier, kill view, privacy, add trap)
│   │   │
│   │   ├── common/             # Modal (focus trap), motion (reduced-motion signal, useSkip), viewport (isPhone), TypeBadge, download
│   │   ├── traps/              # AddTrapDialog (manual entry or pasted signup email)
│   │   ├── scene/              # NightSky (fixed sky, moon, fog, horizon), HeroScene (landing hill)
│   │   ├── art/                # hand-made inline SVG: hound, graves, monsters (idle loops, eye glow), weapons, candle, trophy
│   │   ├── parserDialogs/      # column mapping, date format, sign, direction (PDF/Excel) and sheet questions
│   │   │
│   │   ├── landing/
│   │   │   ├── Landing.tsx     # drop zone + file input + demo button + privacy link
│   │   │   ├── PrivacyDialog.tsx  # connect-src 'none' and how to check it
│   │   │   ├── fileIntake.ts   # .csv/.txt, 5 MB, File.text()
│   │   │   ├── demo.ts         # demo CSV bundled with ?raw
│   │   │   └── Landing.css
│   │   │
│   │   ├── graveyard/
│   │   │   ├── Graveyard.tsx   # graves rise (skippable); monsters, Sleeping, Tamed and Laid to rest
│   │   │   ├── graveOrder.ts   # pure: monsters by annual cost, then sleeping regular subscriptions
│   │   │   ├── Hud.tsx         # Saved per year (aria-live), Undo, End the hunt; phone: one row + More
│   │   │   ├── Odometer.tsx    # rolling digits for the HUD counter (visual only)
│   │   │   ├── MoreMenu.tsx    # menu button (keyboard, focus management)
│   │   │   ├── SkippedRows.tsx # "N rows skipped" with line numbers and reasons
│   │   │   ├── HoundAnimation.tsx   # parsing progress; respects prefers-reduced-motion
│   │   │   ├── GraveRow.tsx    # single grave + rising monster
│   │   │   └── Graveyard.css
│   │   │
│   │   ├── dossier/
│   │   │   ├── Dossier.tsx     # monster detail panel / modal
│   │   │   ├── PriceChart.tsx  # SVG chart for Vampire price history
│   │   │   ├── Interrogation.tsx   # "Do you still use it?" UI (Ghost and Trap wording)
│   │   │   ├── TrapDetails.tsx # the trial a Trap stands for (instead of a charge list)
│   │   │   └── Dossier.css
│   │   │
│   │   ├── killview/
│   │   │   ├── KillView.tsx    # weapon, kill-kit slot, sticky "I cancelled it" footer, dust
│   │   │   ├── KillMoment.tsx  # strike, crumble, coins to the HUD (skippable, at most 1.6 s)
│   │   │   ├── killMomentState.ts  # signal: kill moment playing (HUD spotlight, late roll)
│   │   │   ├── KitStep.tsx     # numbered, collapsible kit step with a Done tick
│   │   │   ├── KillKitSlot.tsx # the slot; renders KillKit
│   │   │   ├── KillKit.tsx     # recipe, notes, .ics, letter fields
│   │   │   ├── LetterBlock.tsx # read-only letter, Copy ("Copied"), Download .txt
│   │   │   ├── clipboard.ts    # copy with an "unavailable" fallback
│   │   │   └── KillView.css
│   │   │
│   │   └── report/
│   │       ├── Report.tsx      # end-of-hunt summary, counting total, trophy wall + download
│   │       ├── epitaph.ts      # "drank $119.88 a year, staked Dec 2"
│   │       ├── useCountUp.ts   # count-up progress (instant with reduced motion)
│   │       └── Report.css
│   │
│   ├── styles/
│   │   ├── tokens.css          # colour, spacing, typography custom properties
│   │   ├── reset.css
│   │   └── animations.css      # shared keyframes; guarded by prefers-reduced-motion (see design.md)
│   │
│   ├── fixtures/
│   │   ├── SYNTHETIC.md        # notice: all data here is fictional
│   │   └── demo-statement.csv  # synthetic statement for the demo button
│   │
│   ├── utils/
│   │   ├── currency.ts         # amount normalisation, conversion-change detection
│   │   ├── descriptor.ts       # merchant name decoding heuristics
│   │   └── date.ts             # date helpers (no date library dependency)
│   │
│   └── main.tsx                # Vite entry point; mounts <App />
│
├── index.html                  # CSP meta tag (production); Vite injects bundle
├── vite.config.ts
├── tsconfig.json
├── eslint.config.js
├── vitest.config.ts
├── playwright.config.ts
├── package.json
└── README.md
```

## Separation of concerns

- **`parser/`** knows nothing about monsters. It produces `Transaction[]`.
- **`import/`** turns PDF and Excel files into the CSV text `parser/` already reads. It never keeps the header block (owner, passport, account). `pdf/` and `xlsx/` load lazily; only the small core is in the main bundle.
- **`detection/`** knows nothing about UI or stores. Pure functions in, `Charge[]` out.
- **`monsters/`** holds the runtime state machine. It imports from `detection/` but not from `ui/`.
- **`killkit/`** is a static data layer. It has no dependency on monster state.
- **`ui/`** imports from all of the above but nothing imports from `ui/`.
- **`fixtures/`** are never imported in production paths — only in the demo loader and tests.

## File size guidance

Aim for under 400 lines per file. When a file grows past that, look for a natural split: a large `detectVampire.ts` might split into `vampireWindow.ts` (sliding window logic) and `detectVampire.ts` (orchestration). Never split arbitrarily just to hit the number.
