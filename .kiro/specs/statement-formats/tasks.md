# Tasks — statement-formats

## Phase 1 — shared import core + PDF

- [x] 1. Dependencies and privacy: `pdfjs-dist` and `fflate` pinned exactly; `.gitignore` for `*.pdf`, `*.xlsx`, `*.xls` except `src/fixtures/synthetic/`.
- [x] 2. Core types and header row: `src/import/types.ts`, `headerRow.ts` (header detection, header block, column guess, currency from the block) + tests.
- [x] 3. Merchant key: `merchantKey.ts` (volatile tokens, MID/TID, direction phrase) + tests; `ghostName` shows "Card payment · merchant …1234".
- [x] 4. Table building: `buildTable.ts` (grid → table, continuation rows, repeated headers, direction groups, CSV) + tests incl. header-block exclusion.
- [x] 5. Session: `beginImport`, direction question, sheet question; `DirectionDialog` and `SheetChoiceDialog`.
- [x] 6. PDF: `reconstruct.ts` (pure) + tests and page-split property test; `extract.ts`, `loadPdf.ts` (lazy, worker asset, no eval/fonts/network); scanned message.
- [x] 7. Test builders: `gravebank.ts`, `pdfWriter.ts`; PDF integration test with pdf.js in Node.

## Phase 2 — Excel

- [x] 8. `unzip.ts` with archive limits + tests.
- [x] 9. `cells.ts` (serial dates both systems, date formats, numbers) + tests.
- [x] 10. `xlsxReader.ts` (workbook, shared strings, styles, sheets, merged cells, formulas ignored) + `loadXlsx.ts`, sheet choice + tests; `xlsxWriter.ts` builder.
- [x] 11. Intake: `readFile.ts` (extensions, limits, `.xls`/`.ods` message), file picker and drop zone; CSV-vs-XLSX property test.

## Phase 3 — calm UI

- [x] 12. Landing drop zone (R15).
- [x] 13. Add a trap form (R16).
- [x] 14. Graveyard header and grave cards (R17, R18).
- [x] 15. Dossier charges collapsed (R19); kill kit first step open (R20).

## Finish

- [x] 16. e2e: PDF, XLSX, scanned PDF, `.xls`, calm-UI defaults, axe at 375/1280; split the slow axe test.
- [x] 17. Steering `structure.md`; serial verification; bundle and chunk sizes.
