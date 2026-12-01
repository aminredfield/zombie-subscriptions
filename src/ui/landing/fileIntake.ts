/**
 * fileIntake.ts
 * Validate and read a statement file in the browser. No upload, no storage.
 */

export const MAX_BYTES = 5 * 1024 * 1024;

/** The parts of File that intake needs (so tests do not need a real File). */
export interface StatementFileLike {
  name: string;
  size: number;
  text(): Promise<string>;
}

export type IntakeResult = { ok: true; text: string } | { ok: false; message: string };

export const MESSAGES = {
  wrongType: "That doesn't look like a statement. Please choose a .csv or .txt file.",
  tooBig: 'That file is larger than 5 MB. Please export a shorter period and try again.',
  empty: 'That file is empty. Please choose a statement with transactions in it.',
  unreadable: "Your browser couldn't read that file. Please try again.",
  several: 'Please drop one statement at a time.',
} as const;

/** An error message, or null when the name and size are acceptable. */
export function validateFile(file: Pick<StatementFileLike, 'name' | 'size'>): string | null {
  if (!/\.(csv|txt)$/i.test(file.name)) return MESSAGES.wrongType;
  if (file.size > MAX_BYTES) return MESSAGES.tooBig;
  if (file.size === 0) return MESSAGES.empty;
  return null;
}

/** Read a statement with File.text(). Never throws. */
export async function readStatementFile(file: StatementFileLike): Promise<IntakeResult> {
  const problem = validateFile(file);
  if (problem) return { ok: false, message: problem };
  try {
    const text = await file.text();
    if (text.trim() === '') return { ok: false, message: MESSAGES.empty };
    return { ok: true, text };
  } catch {
    return { ok: false, message: MESSAGES.unreadable };
  }
}
