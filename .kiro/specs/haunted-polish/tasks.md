# Tasks — haunted-polish

- [x] 1. Steering and plumbing
  - Add `.kiro/steering/design.md` (palette, type scale, motion, art, CSP).
  - New tokens (sky, stone, earth, lantern, moon) in `tokens.css`.
  - `useSkip` in `ui/common/motion.ts`, `isPhone` in `ui/common/viewport.ts`.
  - e2e `gravesRisen` ignores infinite animations.
  - _Requirements: M1–M4_

- [x] 2. Micro-interactions (R11)
  - Button press scale, dialog entrance, blurred backdrop, focus rings never removed.

- [x] 3. Atmosphere (R1): `ui/scene/NightSky.tsx` + CSS, mounted in `App`.

- [x] 4. Landing hero (R2): `ui/scene/HeroScene.tsx`, title glow, lock pill, demo button glow.

- [x] 5. Hound walk (R3): ground strip, lit graves, "N of T found", transform-only walk, skip on any input; update HoundAnimation tests.

- [x] 6. Monster art (R5): idle loops per type, eye glow parts, Trap jaws, larger sizes.

- [x] 7. Graveyard (R4): `graveOrder.ts` + tests, Sleeping section, stone texture and crack, earth strip, rise with dirt, tilt and eye glow, skip reveal.

- [x] 8. HUD (R6): Odometer with glint, phone one-row layout, More menu + tests.

- [x] 9. Dossier (R7): full-width chart, line draw-in, rise pulse, candle.

- [x] 10. Kill view (R8): sticky footer, KitStep checklist + tests, weapon entrance.

- [x] 11. Kill moment (R9): KillMoment strike/crumble/coins, HUD spotlight, delayed roll, skip.

- [x] 12. End of the hunt (R10): epitaphs, count-up, trophy wall layout; update tests.

- [x] 13. e2e (R12): `e2e/motion.spec.ts`, 375/1280 px scroll and HUD height checks; keep a11y and guards green.

- [x] 14. Verify: lint, unit, build (bundle sizes), CSP, tsc, e2e; update `structure.md`.
