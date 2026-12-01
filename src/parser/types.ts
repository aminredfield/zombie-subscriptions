/**
 * types.ts — All shared types for the statement parser.
 * No logic; pure type declarations.
 */

/** A successfully parsed transaction row. */
export interface Transaction {
  date: string; // ISO 8601: "YYYY-MM-DD"
  amount: number; // integer minor units; negative = money out
  currency: string; // e.g. "USD"; "" if unknown
  originalAmount?: number; // integer minor units in the original currency
  originalCurrency?: string; // e.g. "EUR"
  rawDescriptor: string; // verbatim from the CSV
  normalisedDescriptor: string; // after normaliseDescriptor()
  pending: boolean;
  refund: boolean;
  sourceLine: number; // 1-based line number in the original file
}

/** A row that could not be parsed. */
export interface ParseError {
  sourceLine: number;
  rawLine: string;
  reason: string;
}

/**
 * Parser could not identify all required columns.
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
  exampleRaw: string;
  exampleAsDayFirst: string; // e.g. "1 September 2026"
  exampleAsMonthFirst: string; // e.g. "9 January 2026"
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
  amount?: number; // present when convention is signed-single
  debit?: number; // present when convention is split debit/credit
  credit?: number; // present when convention is split debit/credit
  currency?: number;
  originalAmount?: number;
  originalCurrency?: number;
  sign?: number; // index of a sign/direction column (DR/CR etc.)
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
