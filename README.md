# Zombie Subscriptions

**Drop your card statement into a haunted graveyard and kill the subscriptions that are quietly draining you. Nothing ever leaves your browser.**

**Live:** https://aminredfield.github.io/zombie-subscriptions/

Built for the AWS Kiroween 2026 Hackathon, Costume Contest category.

---

## Try it in 60 seconds

1. Open the live link and press **Try the haunted demo statement**. A hound with a lantern walks the graves while the synthetic statement is read, then each recurring charge rises from its own grave.
2. Click the **Haunt & Stream** grave. Its dossier shows every charge and a price chart (it crept from $7.99 to $9.99).
3. Answer **No** to "Do you still use it?", press the **Kill** button, then **I cancelled it**. The monster turns to dust and the Saved counter goes up.
4. Press **End the hunt** for the yearly savings report, which you can download.
5. Press **Add a trap**, open "Have the signup email?", press **Use a sample signup email**, check the form and press **Add**. The trial rises as a Trap with an `.ics` reminder.
6. Drop [`samples/gravebank-statement.SYNTHETIC.pdf`](samples/gravebank-statement.SYNTHETIC.pdf) or [`samples/gravebank-statement.SYNTHETIC.xlsx`](samples/gravebank-statement.SYNTHETIC.xlsx) on the landing page to see PDF and Excel import, including a Ghost named "Card payment · merchant …1882".

## The five monsters

A bank statement only shows dates, descriptions and amounts, so each monster claims only what those can prove.

| Monster | Weapon | What it means | What it never claims |
|---|---|---|---|
| Zombie | 🥈 Silver | You answered "No, I don't use it". | Usage. A statement has no usage signal, so only your answer makes a Zombie. |
| Vampire | 🪦 Stake | The same charge rose in price, in the original transaction currency. | A price rise from currency conversion. Then it says "Amount changed — may be currency conversion" instead. |
| Doppelganger | 🪞 Mirror | The same service is charged more than once. | |
| Ghost | 🧂 Salt | A recurring charge whose descriptor can't be decoded: "Unknown recurring charge — check it." | Fraud. |
| Trap | 🗝️ Key | A free trial about to turn paid, from a pasted signup email or typed in by you. | Trial dates read from the statement. A statement can't show them. |

One charge can be several monsters at once, for example a Ghost that is also a Vampire. **Saved per year** counts only killed monsters (weekly × 52, monthly × 12, yearly × 1). Tamed monsters are never counted.

## Supported statements

- **CSV and TXT:** comma, semicolon and tab delimiters; preamble lines before the header; ISO, day-first and month-first dates (the app asks when a file is ambiguous); decimal comma or point; signed amounts or debit/credit columns; multi-currency columns. See the [synthetic dialect fixtures](src/fixtures/parser/).
- **PDF with a text layer:** tables are rebuilt from text positions, including multi-line header bands, wrapped descriptions and tables split across pages.
- **Excel:** `.xlsx` and `.xlsm`.
- **Not supported, with a clear message:** `.xls` and `.ods` (save as `.xlsx` or CSV), and scanned PDFs without text.

## Privacy, and how to check it

- The production page carries `Content-Security-Policy: default-src 'self'; connect-src 'none'`, so the browser blocks every outbound request, including any from the app.
- There is no backend, no analytics, no telemetry, and no `localStorage`, `sessionStorage` or `IndexedDB`. Your statement lives in memory and is gone when you close the tab.
- Data leaves the tab only when you press a download button (a letter, an `.ics` reminder, the report).
- `npm run lint` bans `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource` and `sendBeacon` in `src/`. `npm run test:csp` checks the built page's CSP. Every e2e test fails on any CSP violation or off-origin request.

**Check it yourself in DevTools:** open the Network tab, clear it, then drop a statement. Nothing goes to any other address. For a PDF or Excel file you will see the app's own reader script load from this same site the first time (it is fetched only when needed); your statement itself is never sent anywhere. In the Console, `fetch('https://example.com')` is refused by the CSP. In the Elements tab, `<head>` contains the CSP meta tag. Application → Storage stays empty.

## Accessibility

- Full keyboard use with a meaningful focus order. Dialogs trap focus and close with Escape.
- Screen readers get labels on every icon, animation and chart, and a polite live region announces the Saved counter as it changes.
- `prefers-reduced-motion` turns every animation into an instant change, and the hound becomes a still picture.
- WCAG AA contrast; checked with axe in the e2e suite.
- Usable from 375 px wide, with no sideways scrolling.

## Built with Kiro

The whole app was built spec by spec in Kiro. The session-by-session story is in [docs/kiro-journal.md](docs/kiro-journal.md).

**Specs** (requirements, design, tasks):
- [statement-parser](.kiro/specs/statement-parser/): CSV dialects into transactions.
- [monster-detector](.kiro/specs/monster-detector/): recurring charges and monster types.
- [hunt-ui](.kiro/specs/hunt-ui/): the graveyard, dossier and interrogation.
- [kill-kit](.kiro/specs/kill-kit/): cancel recipes, letters, Traps, `.ics`, the report.
- [haunted-polish](.kiro/specs/haunted-polish/): atmosphere, art and motion.
- [statement-formats](.kiro/specs/statement-formats/): PDF and Excel import.

**Steering:** [product](.kiro/steering/product.md), [tech](.kiro/steering/tech.md), [structure](.kiro/steering/structure.md), [privacy](.kiro/steering/privacy.md), [statements](.kiro/steering/statements.md), [design](.kiro/steering/design.md).

**Hooks:**
- [detection-suite-on-save](.kiro/hooks/detection-suite-on-save.json): runs the detection tests when a detection file is saved.
- [lint-and-test-on-save](.kiro/hooks/lint-and-test-on-save.json): lints and tests on save.
- [pre-commit-check](.kiro/hooks/pre-commit-check.json): when a prompt says "pre-commit check", runs [scripts/pre-commit-check.mjs](scripts/pre-commit-check.mjs) (synthetic fixtures, no secrets, LICENSE, lint, tests, build, CSP).

**Property tests** (fast-check):
- [detection.property.test.ts](src/detection/detection.property.test.ts): every detection algorithm.
- [reconstruct.test.ts](src/import/pdf/reconstruct.test.ts): a PDF table split across pages reads the same.
- [band.test.ts](src/import/pdf/band.test.ts): multi-line PDF header bands.
- [xlsxPipeline.test.ts](src/import/xlsx/xlsxPipeline.test.ts): an Excel file and its CSV give the same monsters.
- [merchantKey.test.ts](src/import/merchantKey.test.ts): merchant keys ignore volatile tokens.
- [graveOrder.test.ts](src/ui/graveyard/graveOrder.test.ts): grave ordering.

## Run and test

CI uses Node 22.

```bash
npm ci
npm run dev          # http://localhost:5173/zombie-subscriptions/
npm test             # Vitest unit, integration and property tests
npm run build        # production build to dist/
npm run test:csp     # checks the CSP in the built page
npm run test:e2e     # Playwright against vite preview (run the build first)
npm run samples      # rewrites the synthetic files in samples/
```

## Project structure

```
src/
  parser/      CSV text → transactions (knows nothing about monsters)
  import/      PDF and Excel → CSV text for the parser
  detection/   pure functions: transactions → classified charges
  monsters/    hunt state machine and Saved counter
  killkit/     cancel recipes, letter and dispute templates
  traps/       signup email parsing, Trap store, .ics export
  ui/          Preact components
  fixtures/    synthetic demo and parser statements
e2e/           Playwright tests
samples/       synthetic PDF and Excel statements for trying the app
.kiro/         specs, steering and hooks
```

## Synthetic data

Every statement in this repository is synthetic: the demo CSV, the parser fixtures, the sample email and the files in `samples/`. All brands, people, account numbers and amounts are fictional, and each file has `SYNTHETIC` in its name. Real statements are never committed: `.gitignore` blocks PDF and spreadsheet files outside the synthetic folders, and the pre-commit check rejects unmarked ones.

There are no screenshots that need the network. Any image lives in the repository.

## Third-party libraries

| Library | License | Used for |
|---|---|---|
| [Preact](https://preactjs.com/) | MIT | UI |
| [@preact/signals](https://github.com/preactjs/signals) | MIT | state |
| [pdfjs-dist](https://github.com/mozilla/pdf.js) | Apache-2.0 | reading PDF text, loaded only when you drop a PDF |
| [fflate](https://github.com/101arrowz/fflate) | MIT | unzipping `.xlsx`, loaded only when you drop a spreadsheet |

All of them are bundled. Nothing is loaded from a CDN.

## License

[MIT](LICENSE)
