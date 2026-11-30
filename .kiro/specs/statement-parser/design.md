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

Fixture files live under `src/fixtures/parser/` (a sub-folder of the existing fixtures directory to keep parser fixtures separate from the demo statement).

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

/**
 * Parser could not identify the required columns.
 * The UI should show a column-mapping prompt.
 */
export interface NeedsColumnMapping {
  kind: 'NeedsColumnMapping';
  headerCells: string[];
  /** For each cell index, a heuristic guess at the role, or null. */
  hints: (ColumnRole | null)[];
}

/**
 * Date format is ambiguous (all day-position values ≤ 12).
 * The UI should show a date-format prompt.
 */
export interface NeedsDateFormatChoice {
  kind: 'NeedsDateFormatChoice';
  /** The first ambiguous raw date value found. */
  exampleRaw: string;
  /** That value read as DD/MM/YYYY. */
  exampleAsDayFirst: string;   // e.g. "1 September 2026"
  /** That value read as MM/DD/YYYY. */
  exampleAsMonthFirst: string; // e.g. "9 January 2026"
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
  | NeedsDateFormatChoice;

export type ColumnRole =
  | 'date'
  | 'description'
  | 'amount'
  | 'debit'
  | 'credit'
  | 'currency'
  | 'originalAmount'
  | 'originalCurrency';

/** Resolved column mapping (all required roles filled). */
export interface ColumnMap {
  date: number;
  description: number;
  amount?: number;        // present when convention is signed-single
  debit?: number;         // present when convention is split
  credit?: number;        // present when convention is split
  currency?: number;
  originalAmount?: number;
  originalCurrency?: number;
}

export type DateFormat =
  | 'YYYY-MM-DD'
  | 'DD/MM/YYYY'
  | 'MM/DD/YYYY'
  | 'DD.MM.YYYY'
  | 'D MMM YYYY';

export type DecimalSeparator = '.' | ',';
```

---

## `detectDelimiter.ts`

**Input**: the raw header line string.  
**Output**: `','` | `';'` | `'\t'`.

Algorithm:
1. Count occurrences of each candidate on the line, respecting quoted fields (a character inside `"..."` does not count).
2. Return the character with the highest count. Tie-break: `,` > `;` > `\t`.

---

## `detectColumns.ts`

**Input**: `string[]` of header cell texts (already split by delimiter).  
**Output**: `ColumnMap` | `NeedsColumnMapping`.

Algorithm:
1. Build a synonym map from the table in FR-2.
2. For each cell, normalise (lowercase, trim, collapse spaces) and look up the role.
3. If `date` and `description` are found, and either `amount` or (`debit` and `credit`) are found, return `ColumnMap`.
4. Otherwise return `NeedsColumnMapping` with heuristic hints: a cell that looks like a date gets hint `'date'`, a cell with purely numeric sample values gets hint `'amount'`, etc.

---

## `detectDateFormat.ts`

**Input**: `string[]` of raw date values from the date column (all data rows).  
**Output**: `DateFormat` | `NeedsDateFormatChoice`.

Algorithm:
1. Try each format in order: `YYYY-MM-DD` (regex `^\d{4}-\d{2}-\d{2}$`) → unambiguous, return immediately.
2. Try `DD.MM.YYYY` (regex `^\d{1,2}\.\d{2}\.\d{4}$`) → unambiguous, return immediately.
3. Try `D MMM YYYY` (regex `^\d{1,2} [A-Za-z]{3} \d{4}$`) → unambiguous, return immediately.
4. Try slash-separated (`^\d{1,2}/\d{1,2}/\d{4}$`). Scan all values for a first-position digit > 12. If found → `DD/MM/YYYY`. If a second-position digit > 12 is found first → `MM/DD/YYYY`.
5. If all first-position and second-position digits are ≤ 12 → return `NeedsDateFormatChoice` with the first value read both ways (using the month-name abbreviations for display).

---

## `detectAmountFormat.ts`

**Input**: `string[]` of raw amount cell values.  
**Output**: `{ decimalSep: DecimalSeparator }`.

Algorithm:
1. Find the last non-digit character (excluding a leading `-`) in each value.
2. If any value has `.` as the last non-digit, the decimal separator is `'.'`.
3. If any value has `,` as the last non-digit, the decimal separator is `','`.
4. Default to `'.'` if no separator is found (integer amounts).

---

## `normaliseDescriptor.ts`

**Exports**: `normaliseDescriptor(raw: string): string`

Steps (applied in order):
1. Strip processor prefixes (case-insensitive): `PAYPAL *`, `PAYPL *`, `SQ *`, `PP *`, `TST *`.
2. Strip trailing reference numbers: `\s*\b\d{6,}\b\s*$`.
3. Strip trailing country codes: last token if it is exactly 2 uppercase letters and matches a bundled set of ISO 3166-1 alpha-2 codes.
4. Strip trailing city tokens: last token if it matches a small bundled list of common city abbreviations (kept short; only tokens that are unambiguously city names and not merchant words).
5. Collapse multiple spaces; trim.
6. Title-case the result (`word[0].toUpperCase() + word.slice(1).toLowerCase()` per word, preserving words like "and", "of" in lower case unless first).

The bundled country-code set and city list are plain `Set<string>` literals in the same file. They must not contain any real brand names.

**Idempotency** is guaranteed because step 1 matches whole prefixes (a title-cased descriptor will not re-match a prefix pattern), step 2 matches trailing digit runs (not present after first pass), and steps 5–6 are idempotent by construction.

---

## `parseRow.ts`

**Input**: one split `string[]` row, plus resolved `ColumnMap`, `DateFormat`, `DecimalSeparator`, source line number.  
**Output**: `Transaction` | `ParseError`.

Steps:
1. Extract cells at the mapped column indices. If any required index is out of bounds, return `ParseError`.
2. Parse the date string using the confirmed `DateFormat`; return `ParseError` on failure.
3. Parse the amount: strip thousands separator, replace decimal separator with `.`, parse as float, multiply by 100, round to integer. Apply sign convention (debit column → negate). Return `ParseError` if `isNaN`.
4. Set `pending` and `refund` flags per FR-7.
5. Run `normaliseDescriptor` on the raw descriptor.
6. Return the completed `Transaction`.

---

## `parseCsv.ts` — orchestrator

**Signature**:

```ts
export function parseCsv(
  csv: string,
  options?: { columnMap?: ColumnMap; dateFormat?: DateFormat }
): ParseResult
```

The `options` parameter carries user resolutions when the UI calls back after a `NeedsColumnMapping` or `NeedsDateFormatChoice` result.

**Pipeline**:

```
1. Split into lines (handle \r\n and \n)
2. Skip lines until header found (preamble / # comments)
3. detectDelimiter(headerLine)
4. Split header into cells
5. detectColumns(cells)                 → if NeedsColumnMapping and no override, return it
6. Split all data lines into cell arrays
7. Extract date column values
8. detectDateFormat(dateSamples)        → if NeedsDateFormatChoice and no override, return it
9. Extract amount column values
10. detectAmountFormat(amountSamples)
11. For each data row: parseRow(...)    → collect Transaction[] and ParseError[]
12. Return ParseSuccess { transactions, errors }
```

The orchestrator never mutates global state and never calls any network API.

---

## Property-based test design (`parseCsv.test.ts`)

### PBT-1 — Row count and sum preservation

```
fc.property(
  arbitraryStatementCsv(),   // generates valid CSV strings in any supported dialect
  (csv) => {
    const result = parseCsv(csv);
    assume(result.kind === 'ParseSuccess');
    expect(result.transactions.length).toBe(rowCountOf(csv));
    expect(sum(result.transactions)).toBe(encodedSum(csv));
  }
)
```

`arbitraryStatementCsv` is a fast-check `Arbitrary<string>` that:
- Picks a random delimiter from `[',', ';', '\t']`.
- Picks a random date format from the supported set.
- Generates 1–50 rows of `{ date, amount, descriptor }` with valid values.
- Serialises to CSV string.

### PBT-2 — Round-trip fidelity

```
fc.property(
  arbitraryTransactionList(),
  arbitraryDialect(),
  (transactions, dialect) => {
    const csv = serialiseToCsv(transactions, dialect);
    const result = parseCsv(csv);
    assume(result.kind === 'ParseSuccess');
    for (const [orig, parsed] of zip(transactions, result.transactions)) {
      expect(parsed.date).toBe(orig.date);
      expect(parsed.amount).toBe(orig.amount);
      expect(parsed.rawDescriptor).toBe(orig.rawDescriptor);
    }
  }
)
```

### PBT-3 — Descriptor normalisation idempotency

```
fc.property(
  fc.string({ minLength: 0, maxLength: 80 }),
  (s) => {
    expect(normaliseDescriptor(normaliseDescriptor(s)))
      .toBe(normaliseDescriptor(s));
  }
)
```

---

## File and naming conventions

- All fixtures: `src/fixtures/parser/<name>.SYNTHETIC.csv`. First line: `# SYNTHETIC — all data is fictional`.
- Tests: `src/parser/parseCsv.test.ts` (unit + property). Import fast-check as `import * as fc from 'fast-check'`.
- No `any` without a comment. No `console.log` with row content.
- The `normaliseDescriptor` processor-prefix list is the only place where real processor names (`PAYPAL`, `SQ`) may appear; they are code-level string literals, not UI text.
