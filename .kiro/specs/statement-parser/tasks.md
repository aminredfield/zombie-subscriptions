# Tasks — Statement Parser

## Task 1 — Types and shared interfaces

**File**: `src/parser/types.ts`

Define and export all types from the design document:

- `Transaction` interface (all fields from the design).
- `ParseError` interface.
- `NeedsColumnMapping` interface.
- `NeedsDateFormatChoice` interface.
- `ParseSuccess` interface.
- `ParseResult` discriminated union.
- `ColumnRole` union type.
- `ColumnMap` interface.
- `DateFormat` union type.
- `DecimalSeparator` type.

No logic in this file. No imports other than type-only imports if needed.

**Done when**: `tsc` compiles the file with no errors; all other tasks can import from it.

---

## Task 2 — Delimiter detection

**File**: `src/parser/detectDelimiter.ts`

Implement and export:

```ts
export function detectDelimiter(headerLine: string): ',' | ';' | '\t'
```

- Count occurrences of each candidate, skipping characters inside double-quoted fields.
- Tie-break: `,` > `;` > `\t`.

**Unit tests** (in `src/parser/parseCsv.test.ts` or a co-located `detectDelimiter.test.ts`):
- Comma-separated header → `','`.
- Semicolon-separated header → `';'`.
- Tab-separated header → `'\t'`.
- Header with quoted commas that are not the delimiter (e.g. `"Name,Surname";Amount`) → `';'`.

**Done when**: unit tests pass.

---

## Task 3 — Column detection

**File**: `src/parser/detectColumns.ts`

Implement and export:

```ts
export function detectColumns(
  cells: string[]
): ColumnMap | NeedsColumnMapping
```

- Synonym map per FR-2.
- Returns `ColumnMap` when date + description + (amount or debit+credit) are all found.
- Returns `NeedsColumnMapping` with `hints` otherwise.

**Unit tests**:
- Standard English header → `ColumnMap`.
- Debit/credit header → `ColumnMap` with `debit` and `credit` set.
- Unrecognised header → `NeedsColumnMapping` with correct `kind`.
- Header with extra unknown columns → still returns `ColumnMap` (extras ignored).

**Done when**: unit tests pass.

---

## Task 4 — Date format detection

**File**: `src/parser/detectDateFormat.ts`

Implement and export:

```ts
export function detectDateFormat(
  samples: string[]
): DateFormat | NeedsDateFormatChoice
```

- Detect unambiguous formats first (ISO, DD.MM.YYYY, D MMM YYYY).
- For slash-separated formats, scan for a first-position digit > 12 (→ DD/MM) or second-position > 12 (→ MM/DD).
- If all digits ≤ 12 → `NeedsDateFormatChoice` with `exampleRaw`, `exampleAsDayFirst`, `exampleAsMonthFirst`.

**Unit tests**:
- ISO sample → `'YYYY-MM-DD'`.
- `'01.09.2026'` → `'DD.MM.YYYY'`.
- `'15/09/2026'` (day 15 > 12) → `'DD/MM/YYYY'`.
- `'09/15/2026'` (month-pos 9, day-pos 15) → `'MM/DD/YYYY'`.
- `['01/09/2026', '03/07/2026']` (both ≤ 12) → `NeedsDateFormatChoice`.
- `'1 Sep 2026'` → `'D MMM YYYY'`.

**Done when**: unit tests pass.

---

## Task 5 — Amount format detection

**File**: `src/parser/detectAmountFormat.ts`

Implement and export:

```ts
export function detectAmountFormat(
  samples: string[]
): { decimalSep: DecimalSeparator }
```

- Inspect the last non-digit character of each sample.
- Return `'.'` or `','`; default to `'.'` for all-integer samples.

**Unit tests**:
- `['12.99', '-5.00']` → `'.'`.
- `['12,99', '-5,00']` → `','`.
- `['1,234.56']` → `'.'` (comma is thousands separator).
- `['1.234,56']` → `','` (period is thousands separator).
- `['1500', '200']` → `'.'` (default).

**Done when**: unit tests pass.

---

## Task 6 — Descriptor normalisation

**File**: `src/parser/normaliseDescriptor.ts`

Implement and export:

```ts
export function normaliseDescriptor(raw: string): string
```

Steps per the design. Bundled country-code set and city list as `Set<string>` constants in the same file.

**Unit tests**:
- `'PAYPAL *GRIMBYTE CLOUD'` → `'Grimbyte Cloud'`.
- `'SQ *HAUNT COFFEE LONDON GB'` → `'Haunt Coffee'` (city + country stripped).
- `'GRIMBYTE CLOUD 4829301'` → `'Grimbyte Cloud'` (trailing reference stripped).
- `'  CRYPT  FITNESS  '` → `'Crypt Fitness'` (spaces collapsed).
- Empty string → `''`.

**Property-based test** (PBT-3 — idempotency):
```ts
fc.property(fc.string({ maxLength: 80 }), (s) => {
  expect(normaliseDescriptor(normaliseDescriptor(s))).toBe(normaliseDescriptor(s));
})
```

**Done when**: unit tests and PBT-3 pass.

---

## Task 7 — Row parser

**File**: `src/parser/parseRow.ts`

Implement and export:

```ts
export function parseRow(
  cells: string[],
  columnMap: ColumnMap,
  dateFormat: DateFormat,
  decimalSep: DecimalSeparator,
  sourceLine: number,
  currency: string
): Transaction | ParseError
```

- Extract cells at mapped indices; return `ParseError` if index is out of bounds.
- Parse date per `dateFormat`; return `ParseError` on failure.
- Parse amount; return `ParseError` on `isNaN`.
- Apply pending/refund flags per FR-7.
- Call `normaliseDescriptor`.

**Unit tests**:
- Valid row → correct `Transaction`.
- Row with unparseable date → `ParseError` with reason containing "date".
- Row with unparseable amount → `ParseError` with reason containing "amount".
- Row with too few cells → `ParseError`.
- Debit/credit convention: debit-only row → negative amount; credit-only → positive.
- Pending descriptor flag set correctly.
- Refund descriptor flag set correctly.

**Done when**: unit tests pass.

---

## Task 8 — CSV orchestrator

**File**: `src/parser/parseCsv.ts`

Implement and export:

```ts
export function parseCsv(
  csv: string,
  options?: { columnMap?: ColumnMap; dateFormat?: DateFormat }
): ParseResult
```

Pipeline per the design. Must handle `\r\n` and `\n` line endings. Must pass resolved `options` through to skip column-mapping or date-format prompts on a second call.

**Unit tests** (dialect coverage):
- Dialect 1 fixture (comma, ISO, signed) → `ParseSuccess` with correct row count and amounts.
- Dialect 2 fixture (semicolon, DD.MM.YYYY, decimal comma, debit/credit) → `ParseSuccess`.
- Dialect 3 fixture (tab, preamble) → `ParseSuccess` with preamble skipped.
- Dialect 4 fixture (multicurrency) → `ParseSuccess` with `originalAmount`/`originalCurrency` populated.
- CSV with no recognisable header → `NeedsColumnMapping`.
- CSV with all-ambiguous dates → `NeedsDateFormatChoice`.
- CSV with one bad row among good rows → `ParseSuccess` with that row in `errors`, not in `transactions`.

**Property-based tests** (PBT-1 and PBT-2):

PBT-1 — row count and sum:
```ts
fc.assert(fc.property(arbitraryStatementCsv(), (csv) => {
  const result = parseCsv(csv);
  fc.pre(result.kind === 'ParseSuccess');
  // row count and sum checks
}));
```

PBT-2 — round-trip:
```ts
fc.assert(fc.property(arbitraryTransactionList(), arbitraryDialect(), (txns, dialect) => {
  const csv = serialiseToCsv(txns, dialect);
  const result = parseCsv(csv);
  fc.pre(result.kind === 'ParseSuccess');
  // field-by-field comparison
}));
```

Both `arbitraryStatementCsv`, `arbitraryTransactionList`, `arbitraryDialect`, and `serialiseToCsv` are helper functions defined in the same test file.

**Done when**: unit tests and PBT-1 and PBT-2 pass; `npm test` exits 0.

---

## Task 9 — Synthetic CSV fixtures

**Directory**: `src/fixtures/parser/`

Create four fixture files. Each must have:
- `SYNTHETIC` in the filename.
- `# SYNTHETIC — all data is fictional` as line 1.
- Fictional merchant names only.
- At least 10 data rows.
- One pending row and one refund row.

| Filename | Dialect |
|---|---|
| `dialect-1-comma-iso.SYNTHETIC.csv` | Comma, `YYYY-MM-DD`, single signed Amount, USD |
| `dialect-2-semicolon-eu.SYNTHETIC.csv` | Semicolon, `DD.MM.YYYY`, decimal comma, Debit/Credit columns, EUR |
| `dialect-3-tab-preamble.SYNTHETIC.csv` | Tab, `DD/MM/YYYY`, 5-line preamble, GBP, includes unambiguous day > 12 |
| `dialect-4-multicurrency.SYNTHETIC.csv` | Comma, `YYYY-MM-DD`, Amount + OriginalAmount + OriginalCurrency |

**Done when**: each fixture is parseable by the implemented `parseCsv` with no errors, and each is verified by its corresponding unit test in Task 8.

---

## Task 10 — Wire fixtures into Vitest and confirm full suite

Ensure `parseCsv.test.ts` imports all four fixtures with `?raw` and runs the dialect-specific unit tests from Task 8. Run `npm test`; confirm:

- All unit tests pass.
- PBT-1, PBT-2, PBT-3 pass (fast-check default 100 runs each).
- No `console.log` calls remain in `src/parser/`.
- `npm run lint` exits 0.

**Done when**: `npm test` and `npm run lint` both exit 0 with no skipped tests.
