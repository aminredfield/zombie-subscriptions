# Requirements — statement-formats

Read statements exported as PDF and Excel, not only CSV, and calm the busiest
screens. Detection, money and kill-kit logic do not change beyond what is
listed. Synthetic data only: the fictional bank "Gravebank Statement", a
fictional owner and fictional merchants. Design rules: `.kiro/steering/design.md`.

## The real-world shape (described synthetically)

- A header block above the table: bank name, account owner's name, passport number, birth date, account number, and the account currency ("Счёт № … · UZS").
- A table whose header row repeats on every page. Each record starts with a date (YYYY-MM-DD) and a time, then document date, document number, an unsigned amount like `69599.00`, and a description that wraps over 6–8 lines.
- The direction is only in the description's leading words: "Оплата по карте" is money out; "Поступление", "Возврат оплаты", "Зачисление" are money in.
- Card payments carry no merchant name, only a merchant id and terminal id ("по MID 000000010001882 в TID 10005551"), plus volatile tokens that differ on every row: RRN numbers, file names like `UBCL_…_001.xml`, timestamps, masked card numbers, zero-width spaces (U+200B).

## Phase 1 — shared import core and PDF

### R1 Header block and header row
1. The table header row is detected; everything above it is ignored and never shown, never in the column preview, the report, an error or any download.
2. Repeated header rows (one per page) are skipped.

### R2 Existing pipeline
1. Rows go through the existing parser, including the column-mapping dialog (date, amount, description) when the columns are not recognised.

### R3 Unsigned amounts
1. When no amount is negative and there are no debit/credit columns, ask once: "Which of these are money you paid?"
2. List description groups by their leading words with counts (e.g. "Оплата по карте · 233"); preselect groups whose words mean payment, purchase, оплата or списание (never a refund). Unselected groups are money in.

### R4 Merchant key
1. Volatile tokens are stripped before normalising: RRN and similar long ids, file names, timestamps, masked card numbers, zero-width characters.
2. When no merchant name is left but a merchant or terminal id is present, the charge is grouped by that id and shown as "Card payment · merchant …1882" (last 4 digits). Such recurring charges are Ghost candidates as usual.
3. The same merchant with different RRN, file name or time gets the same key.

### R5 Currency
1. With no currency column, the currency comes from the header block.

### R6 PDF loading
1. `pdfjs-dist` at an exact pinned version (Apache-2.0), loaded lazily only when a `.pdf` is chosen.
2. The worker is a same-origin asset; `isEvalSupported: false`; no font, CMap or network loading; data from an ArrayBuffer. CSP unchanged (`connect-src 'none'`).

### R7 PDF table reconstruction
1. Column bounds come from the header's x-positions; a new record starts when the first column holds a date; wrapped lines are appended to their cell.
2. However records are split across pages, the transactions are the same.

### R8 Scanned PDF
1. A PDF with no text layer shows "This PDF is a scanned image. Export a CSV or a text PDF from your bank."

## Phase 2 — Excel

### R9 Reading .xlsx and .xlsm
1. No SheetJS: unzip with `fflate` (exact pinned version, MIT, lazy-loaded); parse workbook, shared strings, styles and sheet XML with DOMParser.
2. Cached values only; formulas are never evaluated. `.xlsm` is read the same way and nothing in it runs.

### R10 Archive safety
1. Refuse archives over 20 MB uncompressed, with more than 200 entries, or with an entry whose compression ratio is over 100.

### R11 Sheet choice
1. Use the sheet with the most date-like rows; when two sheets are close, ask which (names and row counts).

### R12 Cells
1. Shared and inline strings, numbers, booleans, merged cells, empty rows.
2. Serial dates in the 1900 system (with the Lotus leap-year bug) and the 1904 system when the workbook says so, detected through number formats; text dates as text.
3. Amounts as numbers, or text with spaces, commas, currency signs, a minus or parentheses.

### R13 Unsupported spreadsheets
1. `.xls` and `.ods`: "Save it as .xlsx or CSV and try again."

### R14 Intake
1. The file picker and drop zone accept `.csv`, `.txt`, `.pdf`, `.xlsx`, `.xlsm`. The limit stays 5 MB for CSV/TXT and is 20 MB for PDF and Excel.

## Phase 3 — calm UI

- R15 Landing: "or use your own statement" merges into the drop zone, which mentions "CSV, Excel or PDF" once.
- R16 Add a trap: the form first (Service name, Trial ends on, Price and Currency on one row, Billed as a compact Monthly/Yearly segmented control); the email paste behind a collapsed disclosure "Have the signup email? Paste it to fill the form"; a one-sentence intro.
- R17 Graveyard header: one summary line "7 graves · $X a year at stake" and a small secondary "Add a trap" button next to the heading; the two explanatory paragraphs go.
- R18 Grave cards: name, yearly cost, badge. The billing day only on Doppelganger twins; the monthly price only in the dossier.
- R19 Dossier: "Every charge" collapsed by default ("Show all N charges").
- R20 Kill view: only the first kit step open; the others collapsed with titles visible.

## Privacy, dependencies, budget

- Files never leave the tab. `*.pdf`, `*.xlsx`, `*.xls` are git-ignored except a synthetic fixtures folder.
- No new runtime dependencies besides `pdfjs-dist` and `fflate`.
- The main bundle stays at most 55 KB gzip; PDF and Excel chunks are reported separately.

## Tests

- Synthetic fixtures built in test helpers: a multi-page PDF and a two-sheet XLSX with a header block, repeated headers, wrapped descriptions, U+200B, volatile tokens, serial dates in both systems, text amounts.
- Unit: reconstruction, direction groups, volatile-token stripping, header-block exclusion (owner's name and passport never in any output), serial dates around 1900-02-28/03-01 and the 1904 system, zip-bomb limits.
- Property: different page splits give the same transactions; the same transactions as CSV and XLSX give the same graves.
- e2e: PDF → direction question → graveyard with the Ghost "Card payment · merchant …"; XLSX → expected monsters; scanned PDF and `.xls` messages; calm-UI defaults; axe clean at 375 and 1280 px; CSP guard green during imports.
- Split the slow axe test "add-trap dialog (with errors), trap grave, trap dossier and trap kill kit" into smaller tests.
