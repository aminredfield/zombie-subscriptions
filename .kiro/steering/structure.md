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
│   │   ├── Monster.ts          # Monster interface (id, type[], charge, state)
│   │   ├── monsterStore.ts     # Preact signals store (hunt state machine)
│   │   └── savedCounter.ts     # accumulates annual savings as monsters are killed
│   │
│   ├── killkit/                # cancel recipes and letter templates
│   │   ├── types.ts            # KillKit interface
│   │   ├── recipes.ts          # static map: normalised merchant → KillKit
│   │   ├── letterTemplate.ts   # cancellation letter builder
│   │   └── disputeTemplate.ts  # dispute letter builder
│   │
│   ├── traps/                  # Trap monster (email/manual entry path)
│   │   ├── parseSignupEmail.ts # extract trial-end date from pasted email text
│   │   ├── trapStore.ts        # Preact signals store for user-entered traps
│   │   └── exportIcs.ts        # generate .ics calendar reminder
│   │
│   ├── ui/                     # Preact components
│   │   ├── App.tsx             # root; routes between Landing, Hunt, Report
│   │   │
│   │   ├── landing/
│   │   │   ├── Landing.tsx     # drop zone + demo button
│   │   │   └── Landing.css
│   │   │
│   │   ├── graveyard/
│   │   │   ├── Graveyard.tsx   # renders the monster rows
│   │   │   ├── HoundAnimation.tsx   # parsing progress; respects prefers-reduced-motion
│   │   │   ├── GraveRow.tsx    # single grave + rising monster
│   │   │   └── Graveyard.css
│   │   │
│   │   ├── dossier/
│   │   │   ├── Dossier.tsx     # monster detail panel / modal
│   │   │   ├── PriceChart.tsx  # SVG chart for Vampire price history
│   │   │   ├── Interrogation.tsx   # "Do you still use it?" UI
│   │   │   └── Dossier.css
│   │   │
│   │   ├── killview/
│   │   │   ├── KillView.tsx    # weapon + kill kit; "I cancelled it" button
│   │   │   └── KillView.css
│   │   │
│   │   └── report/
│   │       ├── Report.tsx      # end-of-hunt summary + download
│   │       └── Report.css
│   │
│   ├── styles/
│   │   ├── tokens.css          # colour, spacing, typography custom properties
│   │   ├── reset.css
│   │   └── animations.css      # keyframes; guarded by prefers-reduced-motion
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
- **`detection/`** knows nothing about UI or stores. Pure functions in, `Charge[]` out.
- **`monsters/`** holds the runtime state machine. It imports from `detection/` but not from `ui/`.
- **`killkit/`** is a static data layer. It has no dependency on monster state.
- **`ui/`** imports from all of the above but nothing imports from `ui/`.
- **`fixtures/`** are never imported in production paths — only in the demo loader and tests.

## File size guidance

Aim for under 400 lines per file. When a file grows past that, look for a natural split: a large `detectVampire.ts` might split into `vampireWindow.ts` (sliding window logic) and `detectVampire.ts` (orchestration). Never split arbitrarily just to hit the number.
