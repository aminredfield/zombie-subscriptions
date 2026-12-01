/**
 * detectColumns.ts
 * Map CSV header cells to column roles using a synonym table.
 */

import type { ColumnMap, ColumnRole, NeedsColumnMapping } from './types.js';

/** Normalise a header cell for lookup: lowercase, trim, collapse spaces. */
function norm(s: string): string {
  return s.toLowerCase().trim().replace(/\s+/g, ' ');
}

/** Map normalised header text → role. */
const SYNONYMS: ReadonlyMap<string, ColumnRole> = new Map<string, ColumnRole>([
  // Date — English
  ['date', 'date'],
  ['transaction date', 'date'],
  ['booking date', 'date'],
  ['value date', 'date'],
  ['posted date', 'date'],
  // Date — Russian
  ['дата', 'date'],
  ['дата операции', 'date'],
  // Date — Uzbek
  ['sana', 'date'],

  // Description — English
  ['description', 'description'],
  ['descriptor', 'description'],
  ['merchant', 'description'],
  ['name', 'description'],
  ['narrative', 'description'],
  ['details', 'description'],
  ['memo', 'description'],
  // Description — Russian
  ['описание', 'description'],
  ['назначение платежа', 'description'],
  // Description — Uzbek
  ['tavsif', 'description'],

  // Amount (signed) — English
  ['amount', 'amount'],
  ['transaction amount', 'amount'],
  ['net amount', 'amount'],
  // Amount — Russian
  ['сумма', 'amount'],
  ['сумма операции', 'amount'],
  // Amount — Uzbek
  ['summa', 'amount'],

  // Debit — English
  ['debit', 'debit'],
  ['withdrawal', 'debit'],
  ['money out', 'debit'],
  ['charge', 'debit'],
  // Debit — Russian
  ['списание', 'debit'],

  // Credit — English
  ['credit', 'credit'],
  ['deposit', 'credit'],
  ['money in', 'credit'],
  ['payment', 'credit'],
  // Credit — Russian
  ['зачисление', 'credit'],

  // Currency — English
  ['currency', 'currency'],
  ['ccy', 'currency'],
  // Currency — Russian
  ['валюта', 'currency'],
  // Currency — Uzbek
  ['valyuta', 'currency'],

  // Original amount
  ['original amount', 'originalAmount'],
  ['originalamount', 'originalAmount'],
  ['foreign amount', 'originalAmount'],
  ['fx amount', 'originalAmount'],

  // Original currency
  ['original currency', 'originalCurrency'],
  ['originalcurrency', 'originalCurrency'],
  ['foreign currency', 'originalCurrency'],
  ['fx currency', 'originalCurrency'],

  // Sign / direction
  ['type', 'sign'],
  ['direction', 'sign'],
  ['dr/cr', 'sign'],
  ['transaction type', 'sign'],
]);

/**
 * Heuristic hints for cells that don't match the synonym map.
 * Used to populate NeedsColumnMapping.hints.
 */
function hintForCell(cell: string): ColumnRole | null {
  const n = norm(cell);
  if (/date|дата|sana/.test(n)) return 'date';
  if (/desc|merchant|memo|назначение|tavsif/.test(n)) return 'description';
  if (/amount|сумма|summa/.test(n)) return 'amount';
  if (/debit|withdrawal|списание/.test(n)) return 'debit';
  if (/credit|deposit|зачисление/.test(n)) return 'credit';
  if (/currency|валюта|valyuta|ccy/.test(n)) return 'currency';
  return null;
}

/**
 * Map header cells to a ColumnMap when all required roles are present,
 * or return NeedsColumnMapping listing the cells and heuristic hints.
 *
 * Required roles: date, description, AND (amount OR (debit AND credit)).
 */
export function detectColumns(cells: string[]): ColumnMap | NeedsColumnMapping {  const roleIndex = new Map<ColumnRole, number>();

  for (let i = 0; i < cells.length; i++) {
    const role = SYNONYMS.get(norm(cells[i]));
    if (role !== undefined && !roleIndex.has(role)) {
      roleIndex.set(role, i);
    }
  }

  const hasDate = roleIndex.has('date');
  const hasDesc = roleIndex.has('description');
  const hasAmount = roleIndex.has('amount');
  const hasDebit = roleIndex.has('debit');
  const hasCredit = roleIndex.has('credit');
  const hasAmountConvention = hasAmount || (hasDebit && hasCredit);

  if (hasDate && hasDesc && hasAmountConvention) {
    const map: ColumnMap = {
      date: roleIndex.get('date')!,
      description: roleIndex.get('description')!,
    };
    if (hasAmount) map.amount = roleIndex.get('amount');
    if (hasDebit) map.debit = roleIndex.get('debit');
    if (hasCredit) map.credit = roleIndex.get('credit');
    if (roleIndex.has('currency')) map.currency = roleIndex.get('currency');
    if (roleIndex.has('originalAmount')) map.originalAmount = roleIndex.get('originalAmount');
    if (roleIndex.has('originalCurrency')) map.originalCurrency = roleIndex.get('originalCurrency');
    if (roleIndex.has('sign')) map.sign = roleIndex.get('sign');
    return map;
  }

  // Build hints
  const hints: (ColumnRole | null)[] = cells.map((cell) => {
    const known = SYNONYMS.get(norm(cell));
    return known ?? hintForCell(cell);
  });

  return {
    kind: 'NeedsColumnMapping',
    headerCells: cells,
    hints,
  };
}

/** Type guard: narrows a detectColumns() result to NeedsColumnMapping. */
export function isNeedsColumnMapping(
  result: ColumnMap | NeedsColumnMapping,
): result is NeedsColumnMapping {
  return 'kind' in result;
}
