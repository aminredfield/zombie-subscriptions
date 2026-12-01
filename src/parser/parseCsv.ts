/**
 * parseCsv.ts
 * Orchestrator: entry point for the statement parser.
 * Runs the full pipeline and returns a ParseResult.
 */

import type {
  AmountSign,
  ColumnMap,
  DateFormat,
  ParseError,
  ParseResult,
  ParseSuccess,
  Transaction,
} from './types.js';
import { detectDelimiter } from './detectDelimiter.js';
import { detectColumns, isNeedsColumnMapping } from './detectColumns.js';
import { detectDateFormat } from './detectDateFormat.js';
import { detectAmountFormat, stripCurrencyMarkings } from './detectAmountFormat.js';
import { parseRow } from './parseRow.js';

/** Split a line into fields, respecting RFC 4180 double-quoted fields. */
function splitCsvLine(line: string, delimiter: string): string[] {
  const fields: string[] = [];
  let field = '';
  let inQuote = false;

  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuote && line[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuote = !inQuote;
      }
    } else if (!inQuote && c === delimiter) {
      fields.push(field);
      field = '';
    } else {
      field += c;
    }
  }
  fields.push(field);
  return fields;
}

/**
 * Decide whether a candidate line is a valid header by splitting it on the
 * detected delimiter and requiring at least TWO cells that exactly match
 * known header synonyms. This prevents preamble lines like
 * "Statement date: 01.06.2026" from being mistaken for a header.
 */
function lineIsHeader(line: string, delimiter: string): boolean {
  const cells = splitCsvLine(line, delimiter).map((c) => c.trim().toLowerCase());
  // Import the synonym set inline to avoid a circular dependency
  const KNOWN = new Set<string>([
    'date', 'transaction date', 'booking date', 'value date', 'posted date',
    'дата', 'дата операции', 'sana',
    'description', 'descriptor', 'merchant', 'name', 'narrative', 'details', 'memo',
    'описание', 'назначение платежа', 'tavsif',
    'amount', 'transaction amount', 'net amount',
    'сумма', 'сумма операции', 'summa',
    'debit', 'withdrawal', 'money out', 'charge', 'списание',
    'credit', 'deposit', 'money in', 'payment', 'зачисление',
    'currency', 'ccy', 'валюта', 'valyuta',
    'original amount', 'foreign amount', 'fx amount', 'originalamount',
    'original currency', 'foreign currency', 'fx currency', 'originalcurrency',
    'type', 'direction', 'dr/cr', 'transaction type',
  ]);
  let matches = 0;
  for (const cell of cells) {
    if (KNOWN.has(cell)) matches++;
    if (matches >= 2) return true;
  }
  return false;
}

/** Type guard: narrows parseRow result to ParseError. */
function isParseError(result: Transaction | ParseError): result is ParseError {
  return 'reason' in result;
}

/** Check whether all non-empty single-amount column values are non-negative. */
function allAmountsPositive(rows: string[][], columnMap: ColumnMap): boolean {
  if (columnMap.amount === undefined) return false;
  for (const cells of rows) {
    const raw = (cells[columnMap.amount] ?? '').trim();
    if (!raw) continue;
    const stripped = stripCurrencyMarkings(raw.trim().replace(/^\((.+)\)$/, '-$1')).trim();
    if (stripped.startsWith('-')) return false;
    if (raw.trim().startsWith('-')) return false;
  }
  return true;
}

export interface ParseOptions {
  columnMap?: ColumnMap;
  dateFormat?: DateFormat;
  amountSign?: AmountSign;
}

/**
 * Parse a bank statement CSV string into a list of transactions.
 *
 * Returns:
 *  - ParseSuccess on the happy path.
 *  - NeedsColumnMapping if required columns cannot be identified.
 *  - NeedsDateFormatChoice if the date format is ambiguous.
 *  - NeedsSignChoice if all amounts are positive and no sign column exists.
 *
 * Pass `options` to supply user resolutions from previous calls.
 */
export function parseCsv(csv: string, options: ParseOptions = {}): ParseResult {
  // ── 1. Strip BOM ──────────────────────────────────────────────────────────
  const withoutBom = csv.startsWith('\uFEFF') ? csv.slice(1) : csv;

  // ── 2. Split lines ────────────────────────────────────────────────────────
  const allLines = withoutBom.split(/\r\n|\n/);

  // ── 3. Find header line ───────────────────────────────────────────────────
  // Sniff the delimiter from ALL non-comment, non-blank lines to handle
  // preambles that may have different character distributions.
  const usableLines = allLines.filter((l) => l.trim() && !l.trim().startsWith('#'));
  if (usableLines.length === 0) {
    return { kind: 'NeedsColumnMapping', headerCells: [], hints: [] };
  }

  // Pick the delimiter that wins on the most lines
  let commaTotal = 0, semiTotal = 0, tabTotal = 0;
  for (const l of usableLines) {
    const d = detectDelimiter(l);
    if (d === ',') commaTotal++;
    else if (d === ';') semiTotal++;
    else tabTotal++;
  }
  const sniffDelimiter: ',' | ';' | '\t' =
    tabTotal >= commaTotal && tabTotal >= semiTotal ? '\t'
    : semiTotal >= commaTotal ? ';'
    : ',';

  let headerIdx = -1;
  for (let i = 0; i < allLines.length; i++) {
    const line = allLines[i].trim();
    if (!line || line.startsWith('#')) continue;
    if (lineIsHeader(line, sniffDelimiter)) {
      headerIdx = i;
      break;
    }
  }

  // Fallback: first non-comment line with ≥2 delimiter occurrences
  if (headerIdx === -1) {
    for (let i = 0; i < allLines.length; i++) {
      const line = allLines[i];
      if (!line.trim() || line.trim().startsWith('#')) continue;
      const count = splitCsvLine(line, sniffDelimiter).length - 1; // fields - 1 = separator count
      if (count >= 2) {
        headerIdx = i;
        break;
      }
    }
    if (headerIdx === -1) {
      return { kind: 'NeedsColumnMapping', headerCells: [], hints: [] };
    }
  }

  const headerLine = allLines[headerIdx];

  // ── 4. Detect delimiter (from actual header line) ─────────────────────────
  const delimiter = detectDelimiter(headerLine);
  const headerCells = splitCsvLine(headerLine, delimiter).map((c) => c.trim());

  // ── 5. Column detection ───────────────────────────────────────────────────
  let columnMap: ColumnMap;
  if (options.columnMap) {
    columnMap = options.columnMap;
  } else {
    const colResult = detectColumns(headerCells);
    if (isNeedsColumnMapping(colResult)) return colResult;
    columnMap = colResult;
  }

  // ── 6. Split data lines ───────────────────────────────────────────────────
  const dataLines: string[] = [];
  const dataLineNumbers: number[] = [];
  for (let i = headerIdx + 1; i < allLines.length; i++) {
    const line = allLines[i];
    if (!line.trim() || line.trim().startsWith('#')) continue;
    dataLines.push(line);
    dataLineNumbers.push(i + 1); // 1-based
  }

  const dataRows = dataLines.map((l) => splitCsvLine(l, delimiter));

  // ── 7. Date format detection ──────────────────────────────────────────────
  let dateFormat: DateFormat;
  if (options.dateFormat) {
    dateFormat = options.dateFormat;
  } else {
    const dateSamples = dataRows
      .map((cells) => (cells[columnMap.date] ?? '').trim())
      .filter((s) => s.length > 0);
    const dateResult = detectDateFormat(dateSamples);
    if (typeof dateResult === 'object') return dateResult; // NeedsDateFormatChoice
    dateFormat = dateResult;
  }

  // ── 8. Amount format detection (all amount-bearing columns) ───────────────
  const amountColIndices: number[] = [];
  if (columnMap.amount !== undefined) amountColIndices.push(columnMap.amount);
  if (columnMap.debit !== undefined) amountColIndices.push(columnMap.debit);
  if (columnMap.credit !== undefined) amountColIndices.push(columnMap.credit);
  if (columnMap.originalAmount !== undefined) amountColIndices.push(columnMap.originalAmount);

  const amountSamples: string[] = [];
  for (const idx of amountColIndices) {
    for (const cells of dataRows) {
      const v = (cells[idx] ?? '').trim();
      if (v) amountSamples.push(v);
    }
  }
  const { decimalSep } = detectAmountFormat(amountSamples);

  // ── 9. Sign detection ─────────────────────────────────────────────────────
  let amountSign: AmountSign | 'fromColumn';

  if (columnMap.sign !== undefined) {
    amountSign = 'fromColumn';
  } else if (options.amountSign) {
    amountSign = options.amountSign;
  } else if (columnMap.amount !== undefined && allAmountsPositive(dataRows, columnMap)) {
    const exampleRow = dataLines[0] ?? '';
    return { kind: 'NeedsSignChoice', exampleRow };
  } else {
    amountSign = 'keep';
  }

  // ── 10. File-level currency ───────────────────────────────────────────────
  let fileCurrency = '';
  if (columnMap.currency === undefined && dataRows.length > 0) {
    const firstAmt = (dataRows[0]?.[columnMap.amount ?? 0] ?? '').trim();
    const isoMatch = /\b([A-Z]{3})\b/.exec(firstAmt);
    if (isoMatch) fileCurrency = isoMatch[1] ?? '';
  }

  // ── 11. Parse rows ────────────────────────────────────────────────────────
  const transactions: Transaction[] = [];
  const errors: ParseError[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const cells = dataRows[i];
    const lineNumber = dataLineNumbers[i];
    const rawLine = dataLines[i];

    let rowCurrency = fileCurrency;
    if (columnMap.currency !== undefined) {
      rowCurrency = (cells[columnMap.currency] ?? '').trim() || fileCurrency;
    }

    const result = parseRow(
      cells,
      columnMap,
      dateFormat,
      decimalSep,
      amountSign,
      lineNumber,
      rowCurrency,
      rawLine,
    );

    if (isParseError(result)) {
      errors.push(result);
    } else {
      transactions.push(result);
    }
  }

  // ── 12. Return ────────────────────────────────────────────────────────────
  const success: ParseSuccess = { kind: 'ParseSuccess', transactions, errors };
  return success;
}
