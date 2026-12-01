# Design — Statement Parser

## Module layout

All files live under `src/parser/`. Each file has one responsibility and stays under 400 lines.

```
src/parser/
├── types.ts               # All shared types (Transaction, ParseResult, errors, etc.)
├── detectDelimiter.ts     # Sniff comma / semicolon / tab from the header line
├── detectColumns.ts       # Map header cells to column roles; produce NeedsColumnMapping
├── detectDateFormat.ts    # Identify date format; produce NeedsDateFormatChoice
├── detectAmountFormat.ts  # Identify decimal separator and amount convention
├── normaliseDescriptor.ts # Strip prefixes, refs, suffixes; title-case
├── parseRow.ts            # Parse one data row into a Transaction or ParseError
├── parseCsv.ts            # Orchestrator: entry point, returns ParseResult
└── parseCsv.test.ts       # Unit + property-based tests (Vitest + fast-check)
```

Fixture files live under `src/fixtures/parser/`.

---

## Types (`types.ts`)

```ts
/** A successfully parsed transaction row. */
export interface Transaction {
  date: string;                   // ISO 8601: "YYYY-MM-DD"
  amount: number;                 // integer minor units; negative = money out
  currency: string;               // e.g. "USD"; "" if unknown
  originalAmount?: number;        // integer minor units in the original currency
  originalCurrency?: string;      // e.g. "EUR"
  rawDescriptor: string;          // verbatim from the CSV
  normalisedDescriptor: string;   // after normaliseDescriptor()
  pending: boolean;
  refund: boolean;
  sourceLine: number;             // 1-based line number in the original file
}

/** A row that could not be parsed. */
export interface ParseError {
  sourceLine: number;
  rawLine: string;
  reason: string;
}

/** Parser could not identify the required columns. */
export interface NeedsColumnMapping {
  kind: 'NeedsColumnMapping';
  headerCells: string[];
  hints: (ColumnRole | null)[];
}

/** Date format is ambiguous (all day-position values ≤ 12). */
export interface NeedsDateFormatChoice {
  kind: 'NeedsDateFormatChoice';
  exampleRaw: string;
  exampleAsDayFirst: string;
  exampleAsMonthFirst: string;
}

/**
 * Every amount is positive and no sign/direction column exists.
 * The UI asks: "Are these amounts money spent?"
 */
export interface NeedsSignChoice {
  kind: 'NeedsSignChoice';
  exampleRow: string;
}

/** Happy-path result. */
export interface ParseSuccess {
  kind: 'ParseSuccess';
  transactions: Transaction[];
  errors: ParseError[];
}

export type ParseResult =
  | ParseSuccess
  | NeedsColumnMapping
  | NeedsDateFormatChoice
  | NeedsSignChoice;

export type ColumnRole =
  | 'date'
  | 'description'
  | 'amount'
  | 'debit'
  | 'credit'
  | 'currency'
  | 'originalAmount'
  | 'originalCurrency'
  | 'sign';

/** Resolved column mapping (all required roles filled). */
export interface ColumnMap {
  date: number;
  description: number;
  amount?: number;
  debit?: number;
  credit?: number;
  currency?: number;
  originalAmount?: number;
  originalCurrency?: number;
  sign?: number;              // index of the sign/direction column
}

export type DateFormat =
  | 'YYYY-MM-DD'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY'
  | 'DD.MM.YYYY'
  | 'D MMM YYYY';

export type DecimalSeparator = '.' | ',';

/** How to interpret positive amounts when no sign column is present. */
export type AmountSign = 'negate' | 'keep';
```

---

## `detectDelimiter.ts`

**Input**: the raw header line string.  
**Output**: `','` | `';'` | `'\t'`.

Algorithm:
1. Count occurrences of each candidate on the line, skipping characters inside double-quoted fields.
2. Return the character with the highest count. Tie-break: `,` > `;` > `\t`.

---

## `detectColumns.ts`

**Input**: `string[]` of header cell texts (already split by delimiter).  
**Output**: `ColumnMap | NeedsColumnMapping`.

Synonym map (normalised = lowercase, trimmed, single-spaced):

| Role | Synonyms |
|---|---|
| date | date, transaction date, booking date, value date, posted date, дата, дата операции, sana |
| description | description, descriptor, merchant, name, narrative, details, memo, описание, назначение платежа, tavsif |
| amount | amount, transaction amount, net amount, сумма, сумма операции, summa |
| debit | debit, withdrawal, money out, charge, списание |
| credit | credit, deposit, money in, payment, зачисление |
| currency | currency, ccy, валюта, valyuta |
| originalAmount | original amount, foreign amount, fx amount |
| originalCurrency | original currency, foreign currency, fx currency |
| sign | type, direction, dr/cr, transaction type |

Algorithm:
1. Normalise each cell; look up role in synonym map.
2. If `date`, `description`, and (`amount` or (`debit` and `credit`)) are all found → return `ColumnMap`.
3. Otherwise → return `NeedsColumnMapping` with heuristic hints.

---

## `detectDateFormat.ts`

**Input**: `string[]` of raw date values (from the date column of all data rows).  
Before matching, strip a trailing time component: anything matching `\s+\d{1,2}:\d{2}(:\d{2})?(\s*[APap][Mm])?$`.

**Output**: `DateFormat | NeedsDateFormatChoice`.

Algorithm:
1. `YYYY-MM-DD`: `^\d{4}-\d{2}-\d{2}` → unambiguous.
2. `DD.MM.YYYY`: `^\d{1,2}\.\d{1,2}\.\d{4}` → unambiguous.
3. `D MMM YYYY`: `^\d{1,2}\s+[A-Za-z]{3}` → unambiguous.
4. Slash-separated: `^\d{1,2}/\d{1,2}/\d{4}`. Scan all values:
   - If any first-position digit > 12 → `DD/MM/YYYY`.
   - If any second-position digit > 12 → `MM/DD/YYYY`.
   - If all ≤ 12 → `NeedsDateFormatChoice`.

---

## `detectAmountFormat.ts`

**Input**: `string[]` of raw amount cell values.  
**Output**: `{ decimalSep: DecimalSeparator }`.

Pre-processing before detection: strip currency symbols (`$€£¥`) and trailing/leading ISO codes (`[A-Z]{3}`).

Algorithm:
1. For each cleaned value, find the last character that is not a digit and not a leading `-`.
2. If any value has `.` as that character → `'.'`.
3. If any value has `,` → `','`.
4. Default `'.'`.

The file-level decimal separator is decided once from all values together — not per value.

---

## Amount parsing helper (used in `parseRow.ts`)

Given a raw amount string, `decimalSep`, and `amountSign`:

1. Strip currency symbols (`$€£¥`) and ISO codes.
2. Determine thousands separator: if `decimalSep === '.'` → thousands is `,`; if `decimalSep === ','` → thousands is `.`. Also strip U+0020 (space), U+00A0 (non-breaking space), and `'` (apostrophe) as thousands separators.
3. Remove all thousands-separator occurrences.
4. Replace decimal separator with `.`.
5. `parseFloat`; if `isNaN` → `ParseError`.
6. Multiply by 100; `Math.round`.
7. If `amountSign === 'negate'` → negate all positive values.

---

## Sign detection (in `parseCsv.ts` orchestrator)

After column detection and before row parsing:

1. If a `sign` column is present → set `amountSign = 'fromColumn'` (handled per-row in `parseRow`).
2. Otherwise, extract all amount-column values and check whether every non-empty value is positive (after stripping symbols). If yes → return `NeedsSignChoice` (unless `options.amountSign` is already set).
3. Otherwise → `amountSign = 'keep'` (file has mixed signs; negative = debit as normal).

---

## `normaliseDescriptor.ts`

**Exports**: `normaliseDescriptor(raw: string): string`

Steps:
1. Strip processor prefixes (case-insensitive): `PAYPAL *`, `PAYPL *`, `SQ *`, `PP *`, `TST *`.
2. Strip trailing reference numbers: `\s*\b\d{6,}\b\s*$`.
3. Strip trailing country codes: last token if exactly 2 uppercase letters in bundled ISO 3166-1 set.
4. Strip trailing city tokens: last token if in bundled city list.
5. Collapse multiple spaces; trim.
6. Title-case per word (small words "and", "of", "the" stay lowercase unless first).

Country-code set and city list are `Set<string>` constants in the same file. No real brand names.

**Idempotency**: guaranteed because step 1 matches whole uppercase prefixes (title-cased output won't re-match), step 2 matches trailing digit runs (absent after first pass), steps 5–6 are structurally idempotent.

---

## `parseRow.ts`

**Signature**:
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

Steps:
1. Extract cells at mapped indices; `ParseError` if out of bounds.
2. Strip time component from date string; parse per `dateFormat`; `ParseError` on failure.
3. Parse amount per the amount parsing helper above; `ParseError` on `isNaN`.
   - If `amountSign === 'fromColumn'`: read the sign cell; DR/debit/D/out → negate; CR/credit/C/in → keep positive.
4. Set `pending` and `refund` flags per FR-7.
5. Run `normaliseDescriptor`.
6. Return `Transaction`.

---

## `parseCsv.ts` — orchestrator

**Signature**:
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

**Pipeline**:
```
1.  Strip leading BOM (U+FEFF)
2.  Split on \r\n | \n; skip blank lines and # lines to find header
3.  detectDelimiter(headerLine)
4.  Split header into cells using RFC 4180 CSV splitting
5.  detectColumns(cells)                   → NeedsColumnMapping if unresolved and no override
6.  Split all data lines into cell arrays
7.  Extract date column values; strip time parts
8.  detectDateFormat(dateSamples)          → NeedsDateFormatChoice if unresolved and no override
9.  Extract amount column values
10. detectAmountFormat(amountSamples)
11. Sign detection                         → NeedsSignChoice if all-positive and no override
12. For each data row: parseRow(...)       → collect Transaction[] and ParseError[]
13. Return ParseSuccess { transactions, errors }
```

---

## Property-based test design (`parseCsv.test.ts`)

### PBT-1 — Row count and sum preservation

`arbitraryStatementCsv()` generates:
- Random delimiter from `[',', ';', '\t']`.
- Random date format (always unambiguous — use ISO or DD.MM.YYYY or D MMM YYYY to avoid NeedsDateFormatChoice in the property).
- 1–50 rows with mixed positive/negative amounts (to avoid NeedsSignChoice).
- Serialises to a valid CSV string.

```ts
fc.assert(fc.property(arbitraryStatementCsv(), (csv) => {
  const result = parseCsv(csv);
  fc.pre(result.kind === 'ParseSuccess');
  expect(result.transactions.length + result.errors.length).toBe(dataRowCount(csv));
  expect(sumTransactions(result.transactions)).toBe(encodedSum(csv));
}));
```

### PBT-2 — Round-trip fidelity

```ts
fc.assert(fc.property(arbitraryTransactionList(), arbitraryDialect(), (txns, dialect) => {
  const csv = serialiseToCsv(txns, dialect);
  const result = parseCsv(csv);
  fc.pre(result.kind === 'ParseSuccess');
  for (const [orig, parsed] of zip(txns, result.transactions)) {
    expect(parsed.date).toBe(orig.date);
    expect(parsed.amount).toBe(orig.amount);
    expect(parsed.rawDescriptor).toBe(orig.rawDescriptor);
  }
}));
```

Dialect covers comma+ISO, semicolon+DD.MM.YYYY+decimal-comma, and tab+D MMM YYYY.

### PBT-3 — Descriptor normalisation idempotency

```ts
fc.assert(fc.property(fc.string({ maxLength: 80 }), (s) => {
  expect(normaliseDescriptor(normaliseDescriptor(s))).toBe(normaliseDescriptor(s));
}));
```

---

## File and naming conventions

- All fixtures: `src/fixtures/parser/<name>.SYNTHETIC.csv`. First line: `# SYNTHETIC — all data is fictional`.
- Tests co-located in `src/parser/parseCsv.test.ts`. Import fast-check as `import * as fc from 'fast-check'`.
- No `any` without a comment. No `console.log` with row content.
- Real processor names (`PAYPAL`, `SQ`) appear only in `normaliseDescriptor.ts`.
