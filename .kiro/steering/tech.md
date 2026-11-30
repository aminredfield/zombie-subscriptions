# Tech — Zombie Subscriptions

## Language & build

| Tool | Version target | Notes |
|---|---|---|
| TypeScript | 5.x, `strict: true` | No `any` escapes without a comment explaining why. |
| Vite | 5.x | Dev server for local work; static build for deployment. |
| ESLint | 9.x flat config | Enforced in CI. |

## UI library

**Preact** with **`@preact/signals`** as a separate package. Do not use `preact/compat`. Justification: Preact is ~3 KB, has zero runtime dependencies, supports JSX/TSX and hooks; `@preact/signals` adds fine-grained reactivity without the overhead of `preact/compat`'s React-alias layer. The bundle stays well under 50 KB gzipped even with the full app. Vanilla TS would require manual DOM diffing for the graveyard list; a heavier framework (React, Vue) is unnecessary at this scale.

No component library. All UI is hand-written with CSS custom properties and CSS animations.

## Testing

| Tool | Purpose |
|---|---|
| **Vitest** | Unit and integration tests. Run with `--run` flag in CI (no watch mode). |
| **fast-check** | Property-based tests for the parser and all detection algorithms. Each algorithm must have at least one `fc.property` test covering edge cases. |
| **Playwright** | End-to-end tests against the production build (`vite preview`). |

## Privacy & security hard constraints

- `Content-Security-Policy: default-src 'self'; connect-src 'none'` in the **production build only** (injected via Vite plugin or `index.html` meta tag). The Vite dev server WebSocket is exempt because it is not the production build.
- No analytics, telemetry, or tracking of any kind.
- No external fonts, CDN scripts, or CDN stylesheets at runtime. All assets are bundled or inlined.
- No `localStorage` / `IndexedDB` / `sessionStorage` for statement data. State lives only in memory for the duration of the session.

## Hosting & CI

- Static hosting on **GitHub Pages**. Set Vite `base` to `'/zombie-subscriptions/'` in `vite.config.ts` so asset paths resolve correctly under the Pages subdirectory.
- GitHub Actions workflow:
  1. `npm ci`
  2. `npm run lint`
  3. `npm run test` (Vitest `--run`)
  4. `npm run build`
  5. Playwright e2e against `vite preview`
  6. Upload artifact with `actions/upload-pages-artifact`, deploy with `actions/deploy-pages`. Do **not** use a `gh-pages` branch.

## Synthetic fixtures

All CSV fixtures committed to the repository are **synthetic** — fictional brands, fictional amounts, `SYNTHETIC` in the filename, and `# SYNTHETIC — all data is fictional` as the first line. Real statements are never committed.

The demo button imports its CSV at build time:

```ts
import demoCsv from './fixtures/demo-statement.SYNTHETIC.csv?raw';
```

Never fetch it at runtime. `connect-src 'none'` would block a fetch on the live site.

## Code style

- Files stay under **400 lines** as a typical ceiling. Split at natural seams (parsing, detection, UI component) rather than by line count alone.
- Prefer named exports. Avoid default exports except for Preact components.
- Co-locate unit tests next to source files (`*.test.ts`) or in a `__tests__/` subdirectory for larger suites.
- CSS: one `.css` module per component. Global tokens in `src/styles/tokens.css`.
