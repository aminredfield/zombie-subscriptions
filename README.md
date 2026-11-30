# Zombie Subscriptions

A Halloween-themed browser app that helps you find and kill money leaks in your card statements. Drop a CSV bank statement and the app classifies every recurring charge as a Zombie (unused), Vampire (price creep), Doppelganger (duplicate), Ghost (unrecognised), or Trap (trial about to convert). For each one you can see every charge, get a cancel recipe, and generate a cancellation letter.

**Privacy**: everything runs locally in your browser. No data is sent to any server. The page ships with `Content-Security-Policy: connect-src 'none'` — network requests are blocked at the browser level.

---

## Running locally

```bash
npm install
npm run dev        # Vite dev server at http://localhost:5173/zombie-subscriptions/
```

## Testing

```bash
npm run lint       # ESLint (includes privacy rule — no fetch/XHR/WebSocket in src/)
npm test           # Vitest unit + integration tests (single run)
npm run build      # Production build to dist/
npm run test:e2e   # Playwright e2e against vite preview (requires a build first)
```

## Trying the demo

Click **"Try the haunted demo statement"** on the landing page. It loads a fully synthetic CSV — fictional brands, fictional amounts — bundled into the app at build time.

---

Built for the AWS Kiroween 2026 Hackathon — Costume Contest category.
