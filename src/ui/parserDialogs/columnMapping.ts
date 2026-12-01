/**
 * columnMapping.ts
 * Pure helpers for the "which column is which?" dialog.
 */

import type { ColumnMap, ColumnRole } from '../../parser/types.js';

export const ROLE_OPTIONS: ReadonlyArray<{ role: ColumnRole; label: string }> = [
  { role: 'date', label: 'Date' },
  { role: 'description', label: 'Description' },
  { role: 'amount', label: 'Amount' },
  { role: 'debit', label: 'Money out (debit)' },
  { role: 'credit', label: 'Money in (credit)' },
  { role: 'currency', label: 'Currency' },
  { role: 'originalAmount', label: 'Original amount' },
  { role: 'originalCurrency', label: 'Original currency' },
  { role: 'sign', label: 'Direction (DR / CR)' },
];

const LABEL = new Map<ColumnRole, string>(ROLE_OPTIONS.map((o) => [o.role, o.label]));

export const roleLabel = (role: ColumnRole): string => LABEL.get(role) ?? role;

/** Start from the parser's hints. A role hinted for several columns is kept for the first only. */
export function initialSelection(hints: readonly (ColumnRole | null)[]): (ColumnRole | null)[] {
  const used = new Set<ColumnRole>();
  return hints.map((hint) => {
    if (hint === null || used.has(hint)) return null;
    used.add(hint);
    return hint;
  });
}

export interface MappingResult {
  map?: ColumnMap;
  errors: string[];
  /** Column indexes to mark with aria-invalid. */
  invalid: number[];
}

/**
 * Turn a selection (one role or null per header cell) into a ColumnMap.
 * Required: Date, Description, and at least one of Amount, Money out, Money in.
 * A role can be used for one column only.
 */
export function buildColumnMap(selection: readonly (ColumnRole | null)[]): MappingResult {
  const errors: string[] = [];
  const invalid = new Set<number>();
  const indexByRole = new Map<ColumnRole, number>();

  selection.forEach((role, index) => {
    if (role === null) return;
    const earlier = indexByRole.get(role);
    if (earlier !== undefined) {
      errors.push(`"${roleLabel(role)}" is chosen for more than one column. Pick it once.`);
      invalid.add(earlier);
      invalid.add(index);
      return;
    }
    indexByRole.set(role, index);
  });

  const date = indexByRole.get('date');
  const description = indexByRole.get('description');
  const amount = indexByRole.get('amount');
  const debit = indexByRole.get('debit');
  const credit = indexByRole.get('credit');

  if (date === undefined) errors.push('Choose the Date column.');
  if (description === undefined) errors.push('Choose the Description column.');
  if (amount === undefined && debit === undefined && credit === undefined) {
    errors.push('Choose an Amount column, or a Money out or Money in column.');
  }

  if (errors.length > 0 || date === undefined || description === undefined) {
    return { errors, invalid: [...invalid].sort((a, b) => a - b) };
  }

  const map: ColumnMap = { date, description };
  if (amount !== undefined) map.amount = amount;
  if (debit !== undefined) map.debit = debit;
  if (credit !== undefined) map.credit = credit;
  const currency = indexByRole.get('currency');
  const originalAmount = indexByRole.get('originalAmount');
  const originalCurrency = indexByRole.get('originalCurrency');
  const sign = indexByRole.get('sign');
  if (currency !== undefined) map.currency = currency;
  if (originalAmount !== undefined) map.originalAmount = originalAmount;
  if (originalCurrency !== undefined) map.originalCurrency = originalCurrency;
  if (sign !== undefined) map.sign = sign;
  return { map, errors: [], invalid: [] };
}
