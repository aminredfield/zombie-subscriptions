/**
 * types.ts — the shared import core (PDF and Excel). No logic.
 *
 * A reader turns a file into a grid of text cells; the core turns the grid into
 * an ImportedTable (header block dropped) and then into CSV text for the
 * existing parser.
 */

/** Rows of text cells, as read from a PDF page or a spreadsheet. */
export type Grid = string[][];

/** The statement table: no header block, no repeated headers, one row per record. */
export interface ImportedTable {
  /** The table's own header row. */
  header: string[];
  /** One row per record; wrapped lines already joined into their cell. */
  rows: string[][];
  /** ISO code from the header block when the table has no currency column; '' if none. */
  currency: string;
  /** Where it came from (for messages only). */
  source: 'pdf' | 'xlsx';
}

/** One group of descriptions that start with the same words. */
export interface DirectionGroup {
  /** The leading words, e.g. "Оплата по карте". Also the answer key. */
  key: string;
  count: number;
  /** True when the words mean a payment or purchase (never a refund). */
  preselected: boolean;
}

/**
 * Every amount is unsigned and nothing says which way the money went: ask which
 * description groups are money the user paid. Unselected groups are money in.
 */
export interface NeedsDirectionChoice {
  kind: 'NeedsDirectionChoice';
  groups: DirectionGroup[];
}

/** Two sheets look like statements: ask which one. */
export interface NeedsSheetChoice {
  kind: 'NeedsSheetChoice';
  sheets: Array<{ name: string; rows: number }>;
}

/** What a reader gives back. */
export type ImportOutcome =
  | { ok: true; table: ImportedTable }
  | { ok: true; choice: NeedsSheetChoice; pick: (sheet: string) => ImportOutcome }
  | { ok: false; message: string };
