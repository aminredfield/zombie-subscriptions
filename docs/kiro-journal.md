# Kiro Journal — Zombie Subscriptions

How this project was built with Kiro, session by session. Facts only: what was asked, what Kiro produced,
what went wrong and how it was fixed. Credit figures are Kiro's own estimates shown at the end of each session.

**How we worked.** Kiro IDE wrote all product code, tests, steering, specs and hooks. Between sessions an
independent reviewer (Claude Code) read the diffs, re-ran every check on a clean checkout and ran throwaway
probe tests with tricky inputs (deleted afterwards). Every problem found went back to Kiro as a prompt; Kiro
made every fix. One commit per session or review round.

Kiro surface used throughout: **Kiro IDE** (chat, the built-in Spec agent, agent hooks). Not used: Kiro CLI,
Web, Crew, custom agents, MCP servers, powers.

## Phase 0 — steering, skeleton and hooks (vibe chat)

### Steering: product, tech, structure (`94e2e53`)
- Asked: three steering docs from the product brief. Produced `product.md`, `tech.md`, `structure.md`
  (est. 0.78 credits). Kiro chose Preact with a written justification and a one-way dependency rule
  parser → detection → monsters → ui.
- Review found: the demo statement was described as "loaded" (a runtime fetch would be blocked by our own
  CSP `connect-src 'none'`); no Vite `base` for GitHub Pages; the Vampire rule ignored the original currency.

### Steering: privacy and statements (`1dd1167`)
- Produced `privacy.md` (inclusion: always) and `statements.md` (fileMatch on parser and detection code).
  The chat showed "Included Steering" at once.
- Review found: Ghost was defined as "not an English dictionary word" (most real brand names would become
  Ghosts); ambiguous dates defaulted silently instead of asking the user. Fixed in the next session.

### Skeleton, CI and Pages deploy (`f8da28f`)
- 23 files, est. 4.39 credits. Kiro ran lint, tests and build itself; all green.
- Review found two things Kiro's own run missed: a CSP unit test read `dist/index.html`, so it failed on a
  clean checkout where tests run before the build; and `page.goto('/')` dropped the Pages sub-path. Kiro
  replaced the test with `scripts/check-csp.mjs` (run in CI after the build), and widened the ESLint network
  ban from `fetch(...)` to `window.fetch` / `globalThis.fetch`, proving the rule with `Linter.verify`.

### Agent hooks (`9ff9309`)
- Three hooks in `.kiro/hooks/`: `lint-and-test-on-save` (on save of `src/**/*.ts(x)`), `detection-suite-on-save`
  (on save of parser or detection code), `pre-commit-check` (secret scan, `.kiro` not gitignored, no real
  statements, CSP present). Each calls a script in `scripts/`.
- Kiro hit a shell parser that rejected inline `node -e` commands and moved every hook command into a script.
- Later finding: `pre-commit-check` used `UserPromptSubmit` with a matcher, and it fired on an unrelated prompt.
  Kiro checked its own hook docs, confirmed the matcher is ignored for that event, and changed the script to
  read the hook's stdin payload and skip unless the prompt asks for a pre-commit check.

## Phase 1 — features through specs

### S1 `statement-parser` (`96adf8e`, `d87dd94`)
- Spec agent wrote requirements in EARS (9 functional requirements, 3 property tests, 4 fixtures), design and
  10 tasks. The spec was committed as written, then reviewed before execution.
- Review of the spec found gaps real statements would hit: one amount column where spending is positive; no
  header fallback for non-English exports; dates with a time part; a UTF-8 BOM; currency symbols and
  non-breaking-space thousands separators; a decimal separator decided per value instead of per file. Sent back
  as one amendment; Kiro amended requirements, design and tasks, then executed them.
- First run: tests green, but `npm run build` failed on type errors (Vitest does not type-check) and lint had
  6 errors. Kiro's fix round (est. 18.46 credits): the chat showed "2 hooks triggered" on file saves; Kiro added
  decimal-separator voting across the file, a strict amount pattern, parentheses negatives, delimiter voting
  across all lines (the first preamble line had broken the tab fixture), and ticked every task.
- Fixtures: four SYNTHETIC CSV dialects (comma/ISO, semicolon/Russian headers/BOM, tab with preamble,
  multi-currency with original amounts).

### S2 `monster-detector` (`f8a357a`)
- Spec and all tasks in one run (est. 27.74 credits).
- Probe found: one missed month split a subscription and made a false Doppelganger; 7.99 → 9.99 → 7.99 → 9.99
  was still a Vampire; a "≤ 4 characters" shortcut turned short real names into Ghosts; same-day double billing
  was a no-op; output order depended on input row order; refunds never attached; "HOLLOW TV" lost "TV" as a
  country code.
- Kiro's fix round (est. 30.95 credits): a regression test per item, two new property tests, frozen-input
  tests for no mutation, and it replaced a `Math.random` shuffle in an older test because its failures could
  not be replayed (fast-check seeds can be).

### S3 `hunt-ui` (`e032ff9`)
- Spec and 16 tasks in one run (est. 44.76 credits): landing, hound progress, parser dialogs, graveyard,
  dossier with an SVG price chart, interrogation, kill view, report; 21 Playwright tests (mouse, keyboard-only,
  375 px, reduced motion, axe on every screen, and a guard that fails on any CSP violation or console error).
- Kiro proved the guard with a throwaway spec (a blocked fetch, an inline style and a console error were each
  rejected) and deleted it. It found and fixed an axe `label-content-name-mismatch` on every grave itself.

### S4 `kill-kit` (`1217581`, `8b29f54`)
- Spec and tasks in one run (est. 54.03 credits): static cancel recipes on reserved `.example` domains with a
  generic fallback, cancellation letter and dispute template, traps from a form or a pasted signup email, an
  RFC 5545 `.ics` reminder two days before a trial converts.
- Probe: a 100-character trap name with a comma, a semicolon, an emoji and Cyrillic gave no physical `.ics`
  line over 75 octets and no bare LF.
- Review round (est. 17.81 credits): "Sign in to Pmt's website" leaking a normalised name; the trap kit showing
  a dispute message; grouped prices like 1,299.50 rejected; and a real focus bug: after "Back to the dossier"
  focus fell to `<body>`, so a fast Escape was lost. The modal now listens on the document and only the
  topmost dialog responds.

## Phase 2 — the costume

### `haunted-polish` spec and steering `design.md` (`52a6089`, `2f30edc`)
- New steering doc `design.md` (palette, type, motion and art rules, CSP limits) used by every task.
  59 files, est. 87.92 credits.
- Night sky with drifting fog, a hero scene with the hound's lantern, textured tombstones, an idle loop per
  monster, an odometer counter, a kill moment per weapon (stake, salt, mirror crack, key in lock, silver).
  All motion is transform/opacity/stroke-dashoffset inside `prefers-reduced-motion: no-preference`; CSP
  unchanged (no inline styles).
- Bugs Kiro found itself: the chart measured its width while the dialog was still scaling in; on Windows
  `killMoment.ts` and `KillMoment.tsx` collided by case.

## Phase 3 — real statements

### `statement-formats` spec: PDF, Excel and a calmer UI (`8502634`)
- Trigger: the author wanted to try their own bank statement, which is a PDF. One spec in three phases
  (est. 121.67 credits): a shared import core, PDF via pdf.js (lazy chunk, same-origin worker,
  `isEvalSupported: false`, no fetching), Excel via fflate + DOMParser (cached values only, zip-bomb limits,
  1900/1904 serial dates), and a calm-UI pass.
- The CSV-vs-XLSX property test caught "BONE BROTH BOX" being keyed as "Box".

### What the real PDF taught us (`3c33205`, `a097197`, `2156284`)
- A real bank PDF from the author's own account was run through the import **locally only** (a temporary test
  printing counts, deleted; nothing from it is in this repository). All synthetic tests were green, yet:
  1. The header became 3 columns instead of 5: single-line labels sit vertically centred between two-line
     labels. Kiro now reads the header as a band and clusters columns by x overlap; a new synthetic fixture
     reproduces the exact geometry.
  2. Every card payment keyed to the payment-network and currency words, so 235 payments merged into one
     "merchant" and produced 30 false Doppelgangers; long amounts were wrapped onto the next line and lost a
     digit. Kiro treats those words as noise, falls back to the merchant id ("Card payment · merchant …1882"),
     and joins wrapped digits.
  3. A shop with 130 purchases of varying amounts still looked like a subscription. Kiro added the rule that a
     subscription needs a repeating price (3+ charges at one price, or an exact monthly membership).
- Result on the real statement: every row read, no false monsters, and the honest "No recurring charges found"
  screen. The demo statement still gives the same seven graves.

## Numbers at submission time
- 6 specs, 6 steering docs, 3 agent hooks in `.kiro/`.
- 830 unit, component and property tests (Vitest + fast-check); 49 Playwright e2e tests with axe.
- Main JS bundle about 51 KB gzip; PDF and Excel readers load only when such a file is chosen.
