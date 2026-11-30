# Synthetic Fixtures

All files in this directory are **synthetic** — fictional brands, fictional amounts, invented transaction patterns.

- File names include `SYNTHETIC` (e.g. `demo-statement.SYNTHETIC.csv`).
- Every CSV starts with `# SYNTHETIC — all data is fictional` as line 1.
- No real company names, trademarks, or logos.

These files are imported at build time via Vite's `?raw` loader and are never fetched at runtime.
