/**
 * parseRow.ts
 * Parse one CSV data row into a Transaction or ParseError.
 */

import type {
  AmountSign,
  ColumnMap,
  DateFormat,
  DecimalSeparator,
  ParseError,
  Transaction,
} from './types.js';
import { parseDateToIso } from './detectDateFormat.js';
import { parseAmountToMinorUnits } from './detectAmountFormat.js';
import { normaliseDescriptor } from './normaliseDescriptor.js';

/** Sign-column value normalisation: returns 'debit' | 'credit' | null */
function interpretSignCell(cell: string): 'debit' | 'credit' | null {
  const v = cell.trim().toUpperCase();
  if (v === 'DR' || v === 'D' || v === 'DEBIT' || v === 'OUT') return 'debit';
  if (v === 'CR' || v === 'C' || v === 'CREDIT' || v === 'IN') return 'credit';
  return null;
}

function makeError(sourceLine: number, rawLine: string, reason: string): ParseError {
  return { sourceLine, rawLine, reason };
}

/**
 * Parse a single split CSV row into a Transaction.
 * Returns a ParseError if any required field cannot be parsed.
 */
export function parseRow(
  cells: string[],
  columnMap: ColumnMap,
  dateFormat: DateFormat,
  decimalSep: DecimalSeparator,
  amountSign: AmountSign | 'fromColumn',
  sourceLine: number,
  currency: string,
  rawLine: string,
): Transaction | ParseError {
  // ── Date ──────────────────────────────────────────────────────────────────
  const dateIdx = columnMap.date;
  if (dateIdx >= cells.length) {
    return makeError(sourceLine, rawLine, 'Row too short: date column missing');
  }
  const rawDate = cells[dateIdx]?.trim() ?? '';
  const isoDate = parseDateToIso(rawDate, dateFormat);
  if (!isoDate) {
    return makeError(
      sourceLine,
      rawLine,
      `Could not parse date "${rawDate}" with format ${dateFormat}`,
    );
  }

  // ── Descriptor ────────────────────────────────────────────────────────────
  const descIdx = columnMap.description;
  if (descIdx >= cells.length) {
    return makeError(sourceLine, rawLine, 'Row too short: description column missing');
  }
  const rawDescriptor = cells[descIdx] ?? '';

  // ── Amount ────────────────────────────────────────────────────────────────
  let amount: number;

  if (columnMap.amount !== undefined) {
    // Signed single column
    const amtIdx = columnMap.amount;
    if (amtIdx >= cells.length) {
      return makeError(sourceLine, rawLine, 'Row too short: amount column missing');
    }
    const rawAmt = cells[amtIdx]?.trim() ?? '';

    if (amountSign === 'fromColumn' && columnMap.sign !== undefined) {
      const signCell = cells[columnMap.sign]?.trim() ?? '';
      const signDir = interpretSignCell(signCell);
      const negate = signDir === 'debit';
      // Parse as absolute value, then apply direction
      const absRaw = rawAmt.replace(/^-/, '').trim();
      amount = parseAmountToMinorUnits(absRaw, decimalSep, negate);
    } else if (amountSign === 'negate') {
      // All-positive file, user said these are spending → negate positives
      const rawSign = rawAmt.startsWith('-');
      const absRaw = rawAmt.replace(/^-/, '').trim();
      const absAmount = parseAmountToMinorUnits(absRaw, decimalSep, false);
      amount = rawSign ? absAmount : -absAmount; // keep existing negatives; negate positives
    } else {
      // Normal: parse as-is (negatives stay negative)
      amount = parseAmountToMinorUnits(rawAmt, decimalSep, false);
    }
  } else if (columnMap.debit !== undefined || columnMap.credit !== undefined) {
    // Split debit/credit columns
    const debitRaw = columnMap.debit !== undefined ? (cells[columnMap.debit]?.trim() ?? '') : '';
    const creditRaw = columnMap.credit !== undefined ? (cells[columnMap.credit]?.trim() ?? '') : '';

    const debitVal = debitRaw ? parseAmountToMinorUnits(debitRaw, decimalSep, false) : 0;
    const creditVal = creditRaw ? parseAmountToMinorUnits(creditRaw, decimalSep, false) : 0;

    if ((debitRaw && isNaN(debitVal)) || (creditRaw && isNaN(creditVal))) {
      return makeError(
        sourceLine,
        rawLine,
        `Could not parse amount values: debit="${debitRaw}" credit="${creditRaw}"`,
      );
    }

    amount = creditVal - debitVal;
  } else {
    return makeError(sourceLine, rawLine, 'No amount column found in column map');
  }

  if (isNaN(amount)) {
    return makeError(sourceLine, rawLine, `Could not parse amount in row`);
  }

  // ── Original amount / currency ────────────────────────────────────────────
  let originalAmount: number | undefined;
  let originalCurrency: string | undefined;

  if (columnMap.originalAmount !== undefined) {
    const origRaw = (cells[columnMap.originalAmount] ?? '').trim();
    if (origRaw) {
      // Apply the same sign direction as the main amount so they always agree.
      const origNegate =
        amountSign === 'fromColumn'
          ? amount < 0  // mirror the computed sign
          : amountSign === 'negate'
            ? true        // user said all positives are spending
            : amount < 0; // 'keep': mirror whatever sign the main amount got
      const origAbs = origRaw.replace(/^-/, '').trim();
      const parsed = parseAmountToMinorUnits(origAbs, decimalSep, origNegate);
      if (!isNaN(parsed)) originalAmount = parsed;
    }
  }

  if (columnMap.originalCurrency !== undefined) {
    const origCurrRaw = (cells[columnMap.originalCurrency] ?? '').trim();
    originalCurrency = origCurrRaw || undefined;
  }

  // ── Currency ──────────────────────────────────────────────────────────────
  let txCurrency = currency;
  if (columnMap.currency !== undefined) {
    txCurrency = (cells[columnMap.currency] ?? '').trim() || currency;
  }

  // ── Flags ─────────────────────────────────────────────────────────────────
  const upperDesc = rawDescriptor.toUpperCase();
  const pending =
    /^PENDING[:\s]/i.test(rawDescriptor) || rawDescriptor.startsWith('*');
  const refund =
    amount > 0 &&
    (upperDesc.includes('REFUND') ||
      upperDesc.includes('REVERSAL') ||
      upperDesc.includes('RETURN') ||
      upperDesc.includes('CREDIT') ||
      upperDesc.includes('ВОЗВРАТ')); // Russian: return/refund

  return {
    date: isoDate,
    amount,
    currency: txCurrency,
    originalAmount,
    originalCurrency,
    rawDescriptor,
    normalisedDescriptor: normaliseDescriptor(rawDescriptor),
    pending,
    refund,
    sourceLine,
  };
}
