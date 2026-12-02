---
inclusion: fileMatch
fileMatchPattern: 'src/ui/**,src/styles/**'
---

# Design — Zombie Subscriptions

A night graveyard that feels real, with function that stays obvious. Spooky
design serves clarity; it never replaces it. Read this before touching any
component or stylesheet.

---

## Palette and tokens

All colours live in `src/styles/tokens.css` as custom properties. Components
use tokens, never raw hex for text or borders. (Hex inside hand-made SVG art is fine.)

| Role | Token | Value | Notes |
|---|---|---|---|
| Page (night) | `--color-bg` | `#0a0c13` | darkest; under the sky gradient |
| Sky top → horizon | `--sky-top`, `--sky-mid`, `--sky-horizon` | `#05070d`, `#0d1424`, `#17222b` | backdrop only, no text on it without a surface |
| Surface | `--color-surface`, `--color-surface-2` | `#171c2b`, `#1f2538` | cards, dialogs, HUD |
| Stone | `--stone-1`, `--stone-2`, `--stone-edge` | `#2a3146`, `#222839`, `#7a85a8` | tombstones |
| Earth / grass | `--earth`, `--grass` | `#1a1410`, `#1f3a22` | strips under grave rows |
| Text | `--color-text`, `--color-text-muted` | `#eef1fa`, `#b4bcd2` | AA on every surface |
| Accent (money, primary) | `--color-accent` | `#8be04e` | primary buttons, savings |
| Lantern | `--lantern`, `--lantern-glow` | `#ffd24a`, `rgb(255 210 74 / 0.35)` | glow, coins, light cone |
| Moon | `--moon`, `--moon-glow` | `#f4efd9`, `rgb(244 239 217 / 0.18)` | |
| Focus | `--color-focus` | `#ffd24a` | 3 px outline, 3 px offset, never removed |
| Badges | `--badge-*-fg/bg` | see tokens.css | light text on dark tint, all ≥ 7:1 |

**Contrast:** every text/background pair meets WCAG AA (4.5:1 body, 3:1 large
text and UI borders). Text never sits directly on the moving fog or the sky
gradient unless it is large display text with a solid enough backdrop; body
text always sits on a surface.

## Type scale

| Token | Size | Use |
|---|---|---|
| `--text-sm` | 0.875rem | meta, badges, captions |
| `--text-md` | 1rem | body |
| `--text-lg` | 1.25rem | grave names, card titles |
| `--text-xl` | 1.75rem | screen headings |
| `--text-hero` | clamp(2rem, 8vw, 3.5rem) | the landing title |

Display face: `--font-display` (serif stack, system fonts only). Body:
`--font-body`. Numbers that move (odometer, totals) use `font-variant-numeric: tabular-nums`.
No web fonts: nothing is fetched.

## Motion rules (everywhere)

- Animate only `transform`, `opacity` and SVG `stroke-dashoffset`. Target 60 fps on a mid-range phone.
- Durations: 150–250 ms for UI feedback (press, hover, focus), up to 600 ms for
  entrances, at most 1.6 s for the kill moment. Ease-out for entrances, ease-in for exits.
- Every animation and transition sits inside
  `@media (prefers-reduced-motion: no-preference)`. With reduced motion the state
  changes instantly and nothing is lost (the reset also forces `animation: none`
  and `transition: none` for `reduce`).
- Long sequences (hound walk, rising graves, kill moment) are skippable with any
  click or key and never block input or focus: the controls behind them are
  present and usable from the first frame.
- Infinite idle loops (fog, monster idles, candle) are fine; tests that wait for
  animations to settle ignore infinite ones.
- Animate a wrapper, tilt the child: an element with a finished `fill: both`
  animation cannot take a hover transform, so entrance animations go on wrappers.

## Art rules

- Every illustration is hand-made, original inline SVG in `src/ui/art/` or the
  component that uses it. No icon fonts, no stock art, no external images.
- No real brands, logos or trademarked characters anywhere: art, names, test data.
- Decorative art is `aria-hidden="true"`; informative art has `role="img"` and an `aria-label`.
- SVG parts that animate carry a class (`idle-*`, `eye-glow`, `kill-*`) and use
  `transform-box: fill-box` with an explicit `transform-origin`.

## CSP limits (production: `default-src 'self'; style-src 'self'; connect-src 'none'`)

- No `style` attributes in markup and no `<style>` elements. Dynamic values go
  through CSS classes, SVG presentation attributes, or the Web Animations API
  (`element.animate`), which leaves no style attribute behind.
- If CSSOM `element.style` is ever used, the attribute must be removed again so
  the inline-style guard (`expectNoInlineStyles`) stays green.
- No new runtime dependencies, no web fonts, no CDN, no network.
- `data:` images are allowed by `img-src` and may be used for CSS textures.

## Interaction details

- Buttons press to `scale(0.97)`; dialogs enter with fade and `scale(0.96 → 1)`
  over a blurred backdrop.
- Focus rings are always visible for keyboard focus. Headings focused by script
  may hide the ring only for `:focus:not(:focus-visible)`.
- Touch targets are at least 2.75rem (44 px). Usable at 375 px; nothing scrolls sideways.
- The phone HUD is one row, at most 56 px tall.
