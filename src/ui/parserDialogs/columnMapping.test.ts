import { describe, it, expect } from 'vitest';
import { buildColumnMap, initialSelection } from './columnMapping.js';

describe('initialSelection', () => {
  it('copies the hints', () => {
    expect(initialSelection(['date', null, 'amount'])).toEqual(['date', null, 'amount']);
  });
  it('keeps a role hinted twice for the first column only', () => {
    expect(initialSelection(['amount', 'amount', 'debit'])).toEqual(['amount', null, 'debit']);
  });
});

describe('buildColumnMap', () => {
  it('builds a map from a valid selection', () => {
    const result = buildColumnMap([null, 'date', 'description', 'amount', 'currency']);
    expect(result.errors).toEqual([]);
    expect(result.map).toEqual({ date: 1, description: 2, amount: 3, currency: 4 });
  });

  it('accepts debit and credit instead of an amount', () => {
    const result = buildColumnMap(['date', 'description', 'debit', 'credit']);
    expect(result.map).toEqual({ date: 0, description: 1, debit: 2, credit: 3 });
  });

  it('accepts a single debit column', () => {
    expect(buildColumnMap(['date', 'description', 'debit']).map).toEqual({ date: 0, description: 1, debit: 2 });
  });

  it('carries the optional original-amount and direction roles', () => {
    const result = buildColumnMap(['date', 'description', 'amount', 'originalAmount', 'originalCurrency', 'sign']);
    expect(result.map).toMatchObject({ originalAmount: 3, originalCurrency: 4, sign: 5 });
  });

  it('requires a date column', () => {
    const result = buildColumnMap(['description', 'amount']);
    expect(result.map).toBeUndefined();
    expect(result.errors).toContain('Choose the Date column.');
  });

  it('requires a description column', () => {
    expect(buildColumnMap(['date', 'amount']).errors).toContain('Choose the Description column.');
  });

  it('requires an amount, debit or credit column', () => {
    expect(buildColumnMap(['date', 'description']).errors).toContain(
      'Choose an Amount column, or a Money out or Money in column.',
    );
  });

  it('reports every missing role at once', () => {
    expect(buildColumnMap([null, null]).errors).toHaveLength(3);
  });

  it('rejects a role used for two columns and marks both', () => {
    const result = buildColumnMap(['date', 'date', 'description', 'amount']);
    expect(result.map).toBeUndefined();
    expect(result.invalid).toEqual([0, 1]);
    expect(result.errors[0]).toMatch(/"Date" is chosen for more than one column/);
  });
});
