# Design — haunted-polish

Rules: `.kiro/steering/design.md`. Only `src/ui/**`, `src/styles/**`, e2e and
tests change. `parser/`, `detection/`, `monsters/` logic, money and `killkit/`
are untouched.

## Motion plumbing

- `styles/animations.css` holds the shared keyframes (the kill moment keeps its own in `KillMoment.css`), all inside
  `@media (prefers-reduced-motion: no-preference)`. Component CSS that adds
  transitions or animations wraps them in the same query.
- `ui/common/motion.ts` keeps the `reducedMotion` signal (JS timers) and gains
  `useSkip(active, onSkip)`: while active, any `pointerdown` or `keydown` on the
  document calls `onSkip` once. Listeners are passive and never call
  `preventDefault`, so the click or key still does its own job.
- `ui/common/viewport.ts`: `isPhone` signal from `matchMedia('(max-width: 40rem)')`
  (false where `matchMedia` is missing, as in jsdom).
- e2e `gravesRisen` waits only for finite animations (idle loops are infinite).

## R1 Atmosphere — `ui/scene/NightSky.tsx`

Fixed, `aria-hidden`, `pointer-events: none`, `z-index: 0`; the app shell sits
above it at `z-index: 1`. One SVG for the sky (moon + glow via radial gradient,
stars) and horizon (trees, fence), stretched with
`preserveAspectRatio="xMidYMax slice"`. Fog: three SVG layers, each wider than
the viewport, drifting with `translateX` at 60 s, 90 s and 140 s. Fog opacity
≤ 0.12 so contrast holds; body text always sits on a surface.

## R2 Landing — `ui/scene/HeroScene.tsx`

An SVG scene (hill, three graves, `HoundArt`, a light-cone polygon with a
gradient that flickers by opacity, a front fog band). The title gets a static
`text-shadow`. The privacy button becomes `.lock-pill` with a lock icon
(`aria-hidden`); its text and name are unchanged. The demo button gets a
`::after` glow whose opacity transitions on hover, plus the global press scale.

## R3 Hound walk — `HoundAnimation.tsx`

- Graves on the strip: `max(found, 1)`, or 5 empty graves when nothing was found.
- The hound sits in a full-width `.walk__lane` that animates
  `transform: translateX(0 → calc(100% - hound width))` over `WALK_MS`.
- JS timers mark grave *i* passed at `WALK_MS × (i + 0.5) / N`; a passed grave
  gets `.walk__grave--lit` (a glow element fades in by opacity).
- Counter: "N of T found" (`aria-live="off"`; the existing status line still announces).
- `useSkip(true, finishParsing)`.

## R4 Graveyard

- `ui/graveyard/graveOrder.ts` (pure): `orderGraves(monsters)` →
  `{ hunting, sleeping, tamed, laidToRest }`. Hunting = dormant or zombie with
  at least one type; sleeping = dormant with no type; both lists sorted by
  `annualCost` descending, then id. Tamed and laid-to-rest keep store order.
- Reveal: the existing staggered counter walks `[...hunting, ...sleeping]`;
  unrevealed slots show a mound. `useSkip(revealing, revealAll)`.
- Rise is on the `<li>` (`.grave-plot.anim-rise`), with dirt particle spans.
  The `<button class="grave">` tilts on `:hover`/`:focus-visible` (`rotate(-1.5deg)`),
  and `.eye-glow` parts inside the monster art fade in.
- Stone: layered gradients plus an inline-SVG `data:` crack texture in CSS.
  Earth and grass: `.grave-plot::after`, widened by half the gap so a row joins up.
- Sleeping graves: `.grave--sleeping` (smaller art, desaturated art and badges, text colours unchanged for AA).

## R5 Monster art — `art/MonsterArt.tsx`

Each type wraps its moving part in a class: `idle-cape`, `idle-float`,
`idle-shimmer`, `idle-sway`, `idle-jaw-top`/`idle-jaw-bottom`, `idle-zzz`.
Eye positions get `eye-glow` circles (opacity 0 until hover/focus). The Trap is
redrawn as a pair of toothed jaws on a hinge. Grave art 96 px, dossier art 96 px.

## R6 HUD — `graveyard/Hud.tsx`, `Odometer.tsx`, `MoreMenu.tsx`

- The `role="status"` paragraph (test id `saved-counter`) keeps the exact text
  "Saved per year: …" as visually hidden text; a sibling `aria-hidden` visual
  shows the label and the odometer.
- Odometer: each digit is a column of 0–9 shifted by a class `odo-d<n>`
  (`transform: translateY(-n × 10%)`, 600 ms ease-out). Columns are keyed from
  the right so they persist across lengths. A glint span re-mounts per value.
  During a kill moment the roll waits 0.8 s (`.odo--late`) so coins land first.
- Phone: one row (stacked label/value, "End the hunt", "More"). Desktop: as today.
- More menu: menu-button pattern (`aria-haspopup="menu"`, `aria-expanded`,
  `role="menu"` with `role="menuitem"` buttons), roving focus, Escape/Tab/outside click close.

## R7 Dossier

- `.chart-wrap` loses its max width; the SVG is drawn at the measured width (already in place).
- The line uses `pathLength="1"` with `stroke-dasharray: 1` and animates
  `stroke-dashoffset` 1 → 0 (700 ms). The first point above its predecessor gets
  `.chart__rise` and pulses once.
- `Interrogation` shows an `aria-hidden` `CandleArt` whose flame flickers.

## R8 Kill view

- `.kill__footer` is `position: sticky; bottom: 0` inside the dialog with
  "I cancelled it", "Back to the dossier" and "Saves $X a year".
- `killview/KitStep.tsx`: `<li>` with a "Done" checkbox (name includes the step
  title) and `<details open>` whose `<summary>` holds the step heading; numbers
  come from a CSS counter so headings keep their text. Ticking collapses the
  step. A `role="status"` line says "N of M steps done". `LetterBlock` gains a
  `bare` mode so it can sit inside a step.
- The weapon art enters with `.anim-weapon-in` (translate + rotate + opacity, 450 ms).

## R9 Kill moment — `killview/KillMoment.tsx`

- Rendered by `DustView` on mount unless reduced motion. The kill already
  happened (state and counter); this is decoration.
- Stage: per-weapon strike SVG (`kill-stake`, `kill-salt`, `kill-mirror`,
  `kill-key`, `kill-silver` keyframes), the monster art crumbling, 14 dust
  particle spans, 5 coins.
- Coins fly with the Web Animations API to the HUD counter's rectangle (no style
  attributes). The HUD gets `.hud--spotlight` (above the backdrop,
  `pointer-events: none`) for the moment, and the odometer roll is delayed.
- Ends at 1.6 s, or at once on any click or key (`useSkip`); running WAAPI animations are finished.

## R10 Report — `report/Report.tsx`, `report/epitaph.ts`, `report/useCountUp.ts`

- `epitaph(monster, date)`: "<name> — <verb> <amount> a year, <deed> <Mon D>".
  Verbs by weapon: stake "drank"/"staked", salt "haunted you for"/"salted",
  mirror "doubled up on"/"shattered", key "would have cost"/"locked out",
  silver "fed on"/"silvered". Date = the day of the session (nothing persists, so every kill is today).
- `useCountUp(target, ms)`: rAF from 0 to target; instant with reduced motion.
  The `report-saved` value counts up and ends exact.
- Layout: a banner (trophy art + big total), the stats row, then a grid wall of
  small tombstones.

## R11 Micro-interactions

- `.btn:active { transform: scale(0.97) }` with a 150 ms transition.
- `.modal` enters with `dialog-in` (fade + scale 0.96 → 1, 220 ms) and the backdrop fades in with `backdrop-filter: blur(4px)`.
- `h2:focus { outline: none }` rules become `:focus:not(:focus-visible)`.

## Testing

- Unit: `graveOrder.test.ts`, `MoreMenu.test.tsx`, `KitStep`/kit checklist in
  `KillKit.test.tsx`, `epitaph` and `useCountUp` in `Report.test.tsx`; existing
  App/Dossier/HoundAnimation tests updated where markup moved.
- e2e: `e2e/motion.spec.ts` (motion on: skip walk by key, skip rise by click,
  kill moment skipped by click, report reached, no console errors), plus
  375/1280 px checks for horizontal scroll and the 56 px HUD.
- Bundle sizes from `vite build` output.
