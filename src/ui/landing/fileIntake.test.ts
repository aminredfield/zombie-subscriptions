import { describe, it, expect } from 'vitest';
import { MAX_BINARY_BYTES, MAX_BYTES, MESSAGES, fileKind, readStatementFile, validateFile, type StatementFileLike } from './fileIntake.js';
import { loadDemoStatement } from './demo.js';

function file(name: string, size: number, text: () => Promise<string> = () => Promise.resolve('x')): StatementFileLike {
  return { name, size, text };
}

describe('validateFile', () => {
  it('accepts .csv and .txt in any case', () => {
    expect(validateFile(file('statement.csv', 100))).toBeNull();
    expect(validateFile(file('STATEMENT.CSV', 100))).toBeNull();
    expect(validateFile(file('export.txt', 100))).toBeNull();
  });

  it('accepts PDF and Excel', () => {
    for (const name of ['statement.pdf', 'STATEMENT.PDF', 'statement.xlsx', 'macro.xlsm']) {
      expect(validateFile(file(name, 100))).toBeNull();
    }
  });

  it('sends .xls and .ods to a calm message', () => {
    expect(validateFile(file('old.xls', 100))).toBe(MESSAGES.oldSpreadsheet);
    expect(validateFile(file('sheet.ods', 100))).toBe(MESSAGES.oldSpreadsheet);
    expect(MESSAGES.oldSpreadsheet).toBe('Save it as .xlsx or CSV and try again.');
  });

  it('rejects other types', () => {
    for (const name of ['statement.docx', 'statement', 'statement.csv.exe', 'csv']) {
      expect(validateFile(file(name, 100))).toBe(MESSAGES.wrongType);
    }
  });

  it('accepts exactly 5 MB and rejects one byte more', () => {
    expect(validateFile(file('a.csv', MAX_BYTES))).toBeNull();
    expect(validateFile(file('a.csv', MAX_BYTES + 1))).toBe(MESSAGES.tooBig);
  });

  it('allows 20 MB for PDF and Excel', () => {
    expect(validateFile(file('a.pdf', MAX_BINARY_BYTES))).toBeNull();
    expect(validateFile(file('a.xlsx', MAX_BINARY_BYTES + 1))).toBe(MESSAGES.tooBigBinary);
    expect(fileKind('a.XLSM')).toBe('xlsx');
  });

  it('rejects an empty file', () => {
    expect(validateFile(file('a.csv', 0))).toBe(MESSAGES.empty);
  });
});

describe('readStatementFile', () => {
  it('returns the text', async () => {
    const result = await readStatementFile(file('a.csv', 10, () => Promise.resolve('Date,Amount\n')));
    expect(result).toEqual({ ok: true, text: 'Date,Amount\n' });
  });

  it('does not read a file that fails validation', async () => {
    let read = false;
    const result = await readStatementFile(
      file('a.docx', 10, () => {
        read = true;
        return Promise.resolve('x');
      }),
    );
    expect(result).toEqual({ ok: false, message: MESSAGES.wrongType });
    expect(read).toBe(false);
  });

  it('treats whitespace-only content as empty', async () => {
    const result = await readStatementFile(file('a.csv', 3, () => Promise.resolve('  \n ')));
    expect(result).toEqual({ ok: false, message: MESSAGES.empty });
  });

  it('turns a read failure into a message instead of throwing', async () => {
    const result = await readStatementFile(file('a.csv', 10, () => Promise.reject(new Error('boom'))));
    expect(result).toEqual({ ok: false, message: MESSAGES.unreadable });
  });
});

describe('demo statement', () => {
  it('is bundled text with the SYNTHETIC first line', () => {
    const demo = loadDemoStatement();
    expect(demo.split('\n')[0]).toBe('# SYNTHETIC — all data is fictional');
  });
});
