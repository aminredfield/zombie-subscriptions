/**
 * fileIntake.ts
 * Validate and read a statement file in the browser. No upload, no storage.
 *
 * CSV and TXT are read as text (up to 5 MB). PDF and Excel (up to 20 MB) are
 * read as bytes by readers that are loaded only when such a file is chosen, so
 * pdf.js and fflate are never part of the main bundle.
 */
import type { ImportOutcome } from '../../import/types.js';

export const MAX_BYTES = 5 * 1024 * 1024;
export const MAX_BINARY_BYTES = 20 * 1024 * 1024;

/** The parts of File that intake needs (so tests do not need a real File). */
export interface StatementFileLike {
  name: string;
  size: number;
  text(): Promise<string>;
  arrayBuffer?(): Promise<ArrayBuffer>;
}

export type IntakeResult =
  | { ok: true; text: string }
  | { ok: true; outcome: ImportOutcome }
  | { ok: false; message: string };

export const MESSAGES = {
  wrongType: "That doesn't look like a statement. Please choose a CSV, Excel (.xlsx) or PDF file.",
  oldSpreadsheet: 'Save it as .xlsx or CSV and try again.',
  tooBig: 'That file is larger than 5 MB. Please export a shorter period and try again.',
  tooBigBinary: 'That file is larger than 20 MB. Please export a shorter period and try again.',
  empty: 'That file is empty. Please choose a statement with transactions in it.',
  unreadable: "Your browser couldn't read that file. Please try again.",
  several: 'Please drop one statement at a time.',
} as const;

/** What the file picker accepts. */
export const ACCEPT = '.csv,.txt,.pdf,.xlsx,.xlsm,text/csv,text/plain,application/pdf';

export type FileKind = 'text' | 'pdf' | 'xlsx' | 'old-spreadsheet' | 'other';

export function fileKind(name: string): FileKind {
  if (/\.(csv|txt)$/i.test(name)) return 'text';
  if (/\.pdf$/i.test(name)) return 'pdf';
  if (/\.(xlsx|xlsm)$/i.test(name)) return 'xlsx';
  if (/\.(xls|ods)$/i.test(name)) return 'old-spreadsheet';
  return 'other';
}

/** An error message, or null when the name and size are acceptable. */
export function validateFile(file: Pick<StatementFileLike, 'name' | 'size'>): string | null {
  const kind = fileKind(file.name);
  if (kind === 'other') return MESSAGES.wrongType;
  if (kind === 'old-spreadsheet') return MESSAGES.oldSpreadsheet;
  if (kind === 'text' && file.size > MAX_BYTES) return MESSAGES.tooBig;
  if (kind !== 'text' && file.size > MAX_BINARY_BYTES) return MESSAGES.tooBigBinary;
  if (file.size === 0) return MESSAGES.empty;
  return null;
}

/** Read a statement: text for CSV/TXT, a table (or a question) for PDF/Excel. Never throws. */
export async function readStatementFile(file: StatementFileLike): Promise<IntakeResult> {
  const problem = validateFile(file);
  if (problem) return { ok: false, message: problem };
  const kind = fileKind(file.name);
  try {
    if (kind === 'text') {
      const text = await file.text();
      if (text.trim() === '') return { ok: false, message: MESSAGES.empty };
      return { ok: true, text };
    }
    if (!file.arrayBuffer) return { ok: false, message: MESSAGES.unreadable };
    const data = await file.arrayBuffer();
    const outcome =
      kind === 'pdf'
        ? await (await import('../../import/pdf/loadPdf.js')).readPdf(data)
        : (await import('../../import/xlsx/loadXlsx.js')).readXlsx(data);
    return outcome.ok ? { ok: true, outcome } : { ok: false, message: outcome.message };
  } catch {
    return { ok: false, message: MESSAGES.unreadable };
  }
}
