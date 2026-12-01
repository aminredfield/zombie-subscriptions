# Tasks — Statement Parser

- [x] Task 1 — Types and shared interfaces
- [x] Task 2 — Delimiter detection
- [x] Task 3 — Column detection
- [x] Task 4 — Date format detection
- [x] Task 5 — Amount format detection
- [x] Task 6 — Descriptor normalisation
- [x] Task 7 — Row parser
- [x] Task 8 — CSV orchestrator
- [x] Task 9 — Synthetic CSV fixtures
- [x] Task 10 — Wire fixtures and confirm full suite

---

## Task 1 — Types and shared interfaces

**File**: `src/parser/types.ts`

Define and export all types from the design document:

- `Transaction` interface.
- `ParseError` interface.
- `NeedsColumnMapping` interface.
- `NeedsDateFormatChoice` interface.
- `NeedsSignChoice` interface (`kind: 'NeedsSignChoice'`, `exampleRow: string`).
- `ParseSuccess` interface.
- `ParseResult` discriminated union (includes `NeedsSignChoice`).
- `ColumnRole` union type (includes `'sign'`).
- `ColumnMap` interface (includes optional `sign` field).
- `DateFormat` union type.
- `DecimalSeparator` type.
- `AmountSign` type (`'negate' | 'keep'`).

No logic. No imports other than type-only.

**Done when**: `tsc` compiles with no errors; all other tasks can import from it.

---

## Task 2 — Delimiter detection

**File**: `src/parser/detectDelimiter.ts`

```ts
export function detectDelimiter(headerLine: string): ',' | ';' | '\t'
```

- Count occurrences of each candidate, skipping characters inside double-quoted fields.
- Tie-break: `,` > `;` > `\t`.

**Unit tests** (in `src/parser/parseCsv.test.ts`):
- Comma-separated header → `','`.
- Semicolon-separated header → `';'`.
- Tab-separated header → `'\t'`.
- `"Name,Surname";Amount` (quoted comma, semicolon delimiter) → `';'`.
- Header with quoted tabs → not counted → comma wins.

**Done when**: unit tests pass.

---

## Task 3 — Column detection

**File**: `src/parser/detectColumns.ts`

```ts
export function detectColumns(cells: string[]): ColumnMap | NeedsColumnMapping
```

Synonym map per design (English + Russian + Uzbek).

Returns `ColumnMap` when date + description + (amount or debit+credit) found.  
Returns `NeedsColumnMapping` when **any** required role is missing.

**Unit tests**:
- English header `['Date','Description','Amount']` → `ColumnMap`.
- Russian header `['дата','описание','сумма']` → `ColumnMap`.
- Uzbek header `['sana','tavsif','summa']` → `ColumnMap`.
- Debit/credit header → `ColumnMap` with `debit` and `credit` set.
- `['списание','зачисление','дата','описание']` → `ColumnMap`.
- Header missing date → `NeedsColumnMapping` with `kind === 'NeedsColumnMapping'`.
- Header missing description → `NeedsColumnMapping`.
- Header missing amount/debit/credit → `NeedsColumnMapping`.
- Sign column `['Date','Description','Amount','type']` → `ColumnMap` with `sign` set.

**Done when**: unit tests pass.

---

## Task 4 — Date format detection

**File**: `src/parser/detectDateFormat.ts`

```ts
export function detectDateFormat(
  samples: string[]
): DateFormat | NeedsDateFormatChoice
```

Strip trailing time components before matching. Detect unambiguous formats first; handle slash-separated ambiguity per design.

**Unit tests**:
- `['2026-09-01']` → `'YYYY-MM-DD'`.
- `['2026-09-01 14:33']` (with time) → `'YYYY-MM-DD'`.
- `['01.09.2026']` → `'DD.MM.YYYY'`.
- `['01.09.2026 14:33:05']` (with time) → `'DD.MM.YYYY'`.
- `['15/09/2026']` → `'DD/MM/YYYY'`.
- `['09/15/2026']` → `'MM/DD/YYYY'`.
- `['01/09/2026', '03/07/2026']` (all ≤ 12) → `NeedsDateFormatChoice`.
- `['1 Sep 2026']` → `'D MMM YYYY'`.
- `['1 Sep 2026 09:00']` (with time) → `'D MMM YYYY'`.

**Done when**: unit tests pass.

---

## Task 5 — Amount format detection

**File**: `src/parser/detectAmountFormat.ts`

```ts
export function detectAmountFormat(
  samples: string[]
): { decimalSep: DecimalSeparator }
```

Strip currency symbols and ISO codes before inspecting. Detect once per file.

**Unit tests**:
- `['$12.99', '-$5.00']` → `'.'`.
- `['12,99 €', '-5,00 €']` → `','`.
- `['1,234.56']` → `'.'`.
- `['1.234,56']` → `','`.
- `['12 990,00 UZS']` → `','` (space thousands, comma decimal).
- `['1\u00A0234,56']` (non-breaking-space thousands) → `','`.
- `['1500', '200']` → `'.'` (default).

**Done when**: unit tests pass.

---

## Task 6 — Descriptor normalisation

**File**: `src/parser/normaliseDescriptor.ts`

```ts
export function normaliseDescriptor(raw: string): string
```

Steps per design (processor prefixes, trailing refs, country/city tokens, collapse, title-case).

**Unit tests**:
- `'PAYPAL *GRIMBYTE CLOUD'` → `'Grimbyte Cloud'`.
- `'SQ *HAUNT COFFEE LONDON GB'` → `'Haunt Coffee'`.
- `'GRIMBYTE CLOUD 4829301'` → `'Grimbyte Cloud'`.
- `'  CRYPT  FITNESS  '` → `'Crypt Fitness'`.
- Empty string → `''`.
- Already-normalised string → same string (idempotency unit check).

**Property-based test** (PBT-3):
```ts
fc.assert(fc.property(fc.string({ maxLength: 80 }), (s) => {
  expect(normaliseDescriptor(normaliseDescriptor(s))).toBe(normaliseDescriptor(s));
}));
```

**Done when**: unit tests and PBT-3 pass.

---

## Task 7 — Row parser

**File**: `src/parser/parseRow.ts`

```ts
export function parseRow(
  cells: string[],
  columnMap: ColumnMap,
  dateFormat: DateFormat,
  decimalSep: DecimalSeparator,
  amountSign: AmountSign | 'fromColumn',
  sourceLine: number,
  currency: string,
  rawLine: string,
): Transaction | ParseError
```

Strips time from date before parsing. Strips currency symbols and ISO codes from amount. Handles sign column, debit/credit columns, and `amountSign` override.

**Unit tests**:
- Valid row → correct `Transaction`.
- Date with time component → parsed to date-only ISO.
- Row with unparseable date → `ParseError` mentioning "date".
- Row with unparseable amount → `ParseError` mentioning "amount".
- Row with too few cells → `ParseError`.
- Debit column → negative amount; credit column → positive.
- Sign column value "DR" → negative; "CR" → positive.
- `amountSign = 'negate'` on positive amount → negative `Transaction`.
- Pending flag: descriptor `'PENDING: Grimbyte'` → `pending === true`.
- Refund flag: positive amount with descriptor `'REFUND GRIMBYTE'` → `refund === true`.
- Amount `'$12.99'` with decimalSep `'.'` → amount `−1299` (negative because debit).
- Amount `'12 990,00 UZS'` with decimalSep `','` → amount `−1299000`.

**Done when**: unit tests pass.

---

## Task 8 — CSV orchestrator

**File**: `src/parser/parseCsv.ts`

```ts
export function parseCsv(
  csv: string,
  options?: {
    columnMap?: ColumnMap;
    dateFormat?: DateFormat;
    amountSign?: AmountSign;
  }
): ParseResult
```

Full pipeline per design. Handles BOM, `\r\n`, preamble, all four intermediate result types, and `options` overrides.

**Unit tests** (dialect coverage):
- Dialect 1 (comma, ISO+time, `$` prefix, signed) → `ParseSuccess`.
- Dialect 2 (semicolon, Russian headers, DD.MM.YYYY, decimal comma, non-breaking-space thousands, debit/credit) → `ParseSuccess`.
- Dialect 3 (tab, preamble, DD/MM/YYYY with day > 12) → `ParseSuccess`.
- Dialect 4 (multicurrency) → `ParseSuccess` with `originalAmount`/`originalCurrency`.
- BOM-prefixed CSV → `ParseSuccess` (BOM stripped).
- All-positive amounts, no sign column → `NeedsSignChoice`; re-call with `options.amountSign = 'negate'` → `ParseSuccess` with negative amounts.
- Sign column present (DR/CR values) → `ParseSuccess` with correct signs.
- CSV missing date column → `NeedsColumnMapping`.
- CSV with all-ambiguous dates → `NeedsDateFormatChoice`.
- One bad row → `ParseSuccess` with that row in `errors`.

**Property-based tests** (PBT-1 and PBT-2) per design.

**Done when**: unit tests and PBT-1/PBT-2 pass; `npm test` exits 0.

---

## Task 9 — Synthetic CSV fixtures

**Directory**: `src/fixtures/parser/`

Each file: `SYNTHETIC` in name, `# SYNTHETIC — all data is fictional` as line 1, fictional merchants only, ≥10 data rows, one pending row, one refund row.

| Filename | Dialect |
|---|---|
| `dialect-1-comma-iso.SYNTHETIC.csv` | Comma, `YYYY-MM-DD` with time parts, `$` prefix amounts, signed, USD |
| `dialect-2-semicolon-ru.SYNTHETIC.csv` | Semicolon, Russian headers (`дата;описание;списание;зачисление;валюта`), `DD.MM.YYYY`, decimal comma, non-breaking-space thousands, RUB |
| `dialect-3-tab-preamble.SYNTHETIC.csv` | Tab, `DD/MM/YYYY` (at least one day > 12), 5-line preamble, GBP |
| `dialect-4-multicurrency.SYNTHETIC.csv` | Comma, `YYYY-MM-DD`, Amount + OriginalAmount + OriginalCurrency |

**Done when**: each fixture is parseable with 0 errors and verified by Task 8 tests.

---

## Task 10 — Wire fixtures and confirm full suite

Ensure `parseCsv.test.ts` imports all four fixtures with `?raw`. Run `npm test`:

- All unit tests pass.
- PBT-1, PBT-2, PBT-3 pass (100 runs each).
- No `console.log` in `src/parser/`.
- `npm run lint` exits 0.
- `npm run build` exits 0.

**Done when**: `npm test`, `npm run lint`, and `npm run build` all exit 0 with no skipped tests.
