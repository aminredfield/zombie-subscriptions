# Requirements — haunted-polish

Hackathon category: Costume Contest. The UI must feel like a real haunted
graveyard, polished and memorable, while every function stays clear.

Out of bounds: parser, detection, money and kill-kit logic do not change. Every
user-facing text stays unless a requirement below changes it. Design rules:
`.kiro/steering/design.md`.

## Global motion rules (apply to every requirement)

- M1 Only `transform`, `opacity` and SVG `stroke-dashoffset` animate. UI feedback 150–250 ms, entrances ≤ 600 ms, kill moment ≤ 1.6 s; ease-out in, ease-in out.
- M2 Every animation is inside `prefers-reduced-motion: no-preference`; with reduced motion state changes are instant and nothing is lost.
- M3 The hound walk, the rising graves and the kill moment are skippable with any click or key and never block input or focus.
- M4 CSP stays: no style attributes, no `<style>`, no new runtime dependencies. Dynamic values go through classes, SVG attributes or the Web Animations API.

## R1 Atmosphere

1. A fixed night backdrop behind every screen: sky gradient, a moon with a soft glow, 2–3 fog layers drifting at different speeds, and a dark horizon with distant trees and a fence.
2. The backdrop is decorative (`aria-hidden`), never takes pointer events, and all text keeps WCAG AA contrast.

## R2 Landing hero

1. A small scene: the hound with its lantern on a hill among a few graves, a light cone from the lantern, fog in front.
2. The title has a faint glow.
3. The privacy line is a visible lock pill whose accessible name stays "Nothing leaves your browser"; it still opens the privacy dialog.
4. The demo button has a lantern-glow hover and a press state.

## R3 Hound walk

1. A full-width ground strip with one grave per recurring charge found (a few empty graves when none).
2. As the hound passes a grave, its lantern lights it; passed graves stay faintly lit.
3. A counter reads "N of T found" (T = recurring charges found) and reaches T when the walk ends.
4. The hound moves by `transform` only. Any click or key skips the walk; Skip still works.

## R4 Graveyard

1. Tombstones look like arched stone with a subtle texture and a crack, standing on a strip of earth and grass.
2. Order: graves with a monster first, by annual cost (highest first); then the regular subscriptions (no monster type) under the heading "Sleeping (regular subscriptions)", smaller and desaturated. Tamed and laid-to-rest pens stay as they are.
3. Rise: each stone pushes up out of the soil with a few dirt particles, staggered. Any click or key reveals all graves at once.
4. Hover and keyboard focus tilt the stone 1–2° and make the monster's eyes glow.

## R5 Monster art

1. Monsters are larger on graves and in dossiers.
2. Each type has an idle loop: Vampire cape sway, Ghost float with changing transparency, Doppelganger mirror shimmer, Zombie sway, Trap jaws slowly opening and closing, Dormant floating "zzz".

## R6 HUD

1. "Saved per year" rolls like an odometer when it changes, with a short coin glint. The accessible text stays "Saved per year: <amount>".
2. On phones (≤ 40rem) the HUD is one row at most 56 px tall: the counter, "End the hunt", and a "More" menu holding Undo and Start over.
3. The More menu is keyboard accessible: Enter/Space/ArrowDown open it and focus the first item, ArrowUp/ArrowDown/Home/End move, Escape closes and returns focus to the button, Tab closes, a click outside closes.

## R7 Dossier

1. The price chart fills the card width at every viewport.
2. Its line draws in on open (`stroke-dashoffset`) and the rise point pulses once.
3. The interrogation card has a flickering candle.

## R8 Kill view

1. A sticky footer inside the dialog keeps "I cancelled it" and the amount it will save always visible.
2. Kit sections are collapsible numbered steps (`details`/`summary`) that can be ticked off; ticks live in memory only and a status line says how many are done.
3. The weapon enters with a short animation.

## R9 Kill moment

1. After "I cancelled it": a strike per weapon (stake thrust, salt scatter, mirror crack, key turning in a lock, silver for a Zombie), the monster crumbles into dust particles, coins fly to the HUD counter, and the counter rolls.
2. At most 1.6 s, skippable with any click or key, never blocks the dialog's buttons. The kill itself (state and counter) happens at once; the moment is decoration.
3. Reduced motion: the result shows at once with no animation.

## R10 End of the hunt

1. A trophy wall of small tombstones with short epitaphs, e.g. "Haunt & Stream — drank $119.88 a year, staked Dec 2".
2. The saved total counts up (instant with reduced motion) and ends on the exact value.
3. The layout reads well in a screenshot at 375 px and 1280 px.

## R11 Micro-interactions

1. Buttons press to scale 0.97.
2. Dialogs enter with fade and scale 0.96 → 1 over a blurred backdrop.
3. Keyboard focus rings are visible everywhere and never removed.

## R12 Tests and checks

1. All existing unit, e2e, axe, CSP-violation, inline-style and console-error guards stay green; the reduced-motion e2e still passes.
2. A new e2e with motion on runs demo → kill → report, proves skipping works and nothing blocks input, with no console errors.
3. Unit tests: grave ordering, the HUD More menu (keyboard and focus), the kit step checklist.
4. At 375 px and 1280 px: no horizontal scroll; the phone HUD is at most 56 px tall.
5. Bundle budget: JS ≤ 55 KB gzip, CSS ≤ 20 KB gzip.
