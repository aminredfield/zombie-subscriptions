# Design — statement-formats

## Principle: tables in, CSV text through the existing parser

PDF and Excel readers produce a **grid** (`string[][]`). The shared import core
turns a grid into an `ImportedTable` (header + records + currency, header block
dropped) and then into CSV text that the existing `parseCsv` already handles.
Nothing in `parser/` or `detection/` changes; the column-mapping, date-format
and skipped-rows paths all work as they do for CSV.

```
.pdf  ─ pdfjs-dist (lazy) ─ positioned text ─ reconstructTable ─┐
.xlsx ─ fflate (lazy) ─ XML (DOMParser) ─ sheet grids ──────────┼─ importGrid ─ ImportedTable ─ tableToCsv ─ parseCsv ─ detectAll
.csv  ───────────────────────────────────────────────────────────────────────────────────────── parseCsv ─ detectAll
```

## Shared core — `src/import/` (main bundle, small)

- `types.ts`: `ImportedTable { header, rows, currency, source }`,
  `NeedsDirectionChoice { groups: DirectionGroup[] }`,
  `NeedsSheetChoice { sheets: { name, rows }[] }`, `ImportOutcome`.
- `headerRow.ts`
  - `isHeaderRow(cells)`: at least two cells contain a header keyword (date,
    дата, sana, amount, сумма, summa, description, описание, назначение,
    details, …) and no cell is a date or an amount.
  - `findHeaderRow(grid)`: the first such row. Rows above it are the
    **header block**: read only for the currency, then dropped.
  - `guessColumnMap(header)`: date = first header containing a date word
    (preferring "date and time"/"дата и время"/"дата операции" over "document
    date"), amount, description, currency. `null` when not sure, so the
    existing column-mapping dialog asks.
  - `currencyFromBlock(lines)`: an ISO code after "·", "Валюта", "Currency" or
    at the end of the account line; also a currency word (сум/UZS, руб/RUB).
- `merchantKey.ts`
  - `stripVolatile(text)`: removes U+200B/C/D/FEFF (and maps NBSP to a space),
    RRN tokens, file names (`*.xml|json|txt|csv|dat`), ISO and dotted dates,
    clock times, masked card numbers, standalone digit runs of 6 or more, then
    collapses whitespace.
  - `cardIds(text)`: MID and TID digits.
  - `directionPhrase(text)`: the known leading phrase ("Оплата по карте",
    "Поступление", "Возврат оплаты", "Зачисление", "Card payment", …) or the
    first two words.
  - `merchantKey(text)`: strip volatile → drop the leading direction phrase and
    filler words → if a name is left, that name (with "Refund " kept in front for
    money-in refund phrases, so refunds still attach); otherwise, with a MID/TID,
    `MID000000010001882` (letters + digits only, so `normaliseDescriptor` keeps
    the digits and `detectGhost` sees mostly digits → Ghost).
- `buildTable.ts`
  - `importGrid(grid, extraBlock)`: header row, header block, repeated
    headers skipped, continuation rows (no date in the date column) appended to
    the previous record's cells, empty rows dropped, currency.
  - `directionGroups(table, descIdx)`: groups by `directionPhrase`, counts,
    preselection (payment words, never refund words).
  - `tableToCsv(table, { descIdx, amountIdx, outflow })`: every cell quoted;
    the description replaced by `merchantKey`; for unsigned tables the outflow
    groups' amounts get a leading minus; a `Currency` column appended when the
    table has none and the header block named one.

Display: `monsters/Monster.ts` `ghostName` turns a raw `MID…`/`TID…` descriptor
into "Card payment · merchant …1882" (last 4). The dossier still lists the raw
id, which is what the bank needs to identify the merchant.

## Session — `monsters/parseSession.ts`

`beginImport(table)` keeps the table (not text) and runs:
`csv = tableToCsv(table, …)` → `parseCsv(csv, options)`. If the parser answers
`NeedsSignChoice` for an imported table, the session asks
`NeedsDirectionChoice` instead; the answer (`outflow` group keys) is kept and
the CSV is rebuilt with minus signs and `amountSign: 'keep'`. The core's
`guessColumnMap` seeds `options.columnMap`; a user mapping replaces it.
`NeedsSheetChoice` comes before any of this (from the Excel reader).

## PDF — `src/import/pdf/` (lazy chunk)

- `loadPdf.ts`: `import('pdfjs-dist')`, worker from
  `pdfjs-dist/build/pdf.worker.min.mjs?url` (same-origin asset),
  `getDocument({ data, isEvalSupported: false, disableFontFace: true,
  useSystemFonts: false, verbosity: 0 })` with no `cMapUrl` and no
  `standardFontDataUrl`, so nothing is fetched.
- `extract.ts`: per page, `getTextContent()` items → `{ str, x, y }` (top-down y).
- `reconstruct.ts` (pure):
  1. Lines: items grouped by y (tolerance 2.5 pt), sorted by x.
  2. Header: the first line that `isHeaderRow`; its items' x give column
     starts; bound = midpoint-free "start minus 4 pt".
  3. Per page, lines until that page's header are skipped (page 1: the header
     block, kept aside for the currency; later pages: running heads).
  4. A line whose first-column text is a date starts a record; other lines are
     appended cell by cell to the current record — unless the vertical gap is
     over 3× the median line pitch (footers, page numbers).
  5. Records carry over page breaks, so a record split across pages joins up.
- No text at all on any page → the scanned-image message.

## Excel — `src/import/xlsx/` (lazy chunk)

- `unzip.ts`: `fflate.unzipSync` with a `filter` that checks entry count
  (≤ 200), running uncompressed total (≤ 20 MB) and ratio
  (`originalSize / size ≤ 100`, applied from 10 KB up, where a bomb can
  start); a breach throws `ArchiveRefused`. Only the XML parts we read are
  inflated.
- `xlsxReader.ts`: workbook (sheet names, `r:id`, `date1904`), rels,
  shared strings (plain and rich runs), styles (`cellXfs` → `numFmtId`,
  custom `numFmts`), sheets (`<c r t s>`, `<v>`, `<is>`; `<f>` ignored).
  Merged cells keep the top-left value; continuation rows are merged by the
  core.
- `cells.ts`: `isDateFormat(code|id)`, `serialToIso(serial, date1904)`:
  1900 system — 1..59 → 1899-12-31 + n, 60 → the fictitious 1900-02-29
  (left as a number), > 60 → 1899-12-30 + n; 1904 system → 1904-01-01 + n.
  Numbers print as plain decimals; booleans as TRUE/FALSE.
- Sheet choice: date-like rows per sheet; ask when the runner-up has at least
  80 % of the top count.

## Intake — `src/import/readFile.ts`

By extension: `.csv`/`.txt` (5 MB) → text; `.pdf`, `.xlsx`, `.xlsm` (20 MB) →
lazy reader → table; `.xls`/`.ods` → "Save it as .xlsx or CSV and try again.";
anything else → the existing wrong-type message (now naming the formats).

## Calm UI

- Landing: one drop zone ("Drop your statement here", "CSV, Excel or PDF, …",
  "Choose a file"); the separate "or use your own statement" line goes.
- Add a trap: form first; Price + Currency on one row; Billed as a radio
  segmented control; email behind `<details>`.
- Graveyard: `h2` + small "Add a trap" in one row; one summary line.
- Grave: name, yearly cost, badges; the billing day only for Doppelgangers.
- Dossier: charges in `<details>` with summary "Show all N charges".
- Kill kit: the first step open, the rest closed.

## Testing

- Builders in `src/test/`: `gravebank.ts` (synthetic statement records),
  `pdfWriter.ts` (a minimal PDF writer: one Type1 font with a ToUnicode CMap
  so Cyrillic extracts without embedding a font), `xlsxWriter.ts`
  (`fflate.zipSync` + hand-written XML). Used by unit tests, property tests
  and e2e (files built in memory, never committed).
- PDF integration tests run pdf.js (legacy build) in Node.
