/**
 * loadXlsx.ts — the browser Excel reader. Imported lazily by readFile.ts, so
 * fflate and the XML reader load only when a spreadsheet is chosen.
 */
import { importGrid } from '../buildTable.js';
import { isDateCell } from '../headerRow.js';
import type { ImportOutcome } from '../types.js';
import { ArchiveRefused } from './unzip.js';
import { readWorkbook, type Sheet } from './xlsxReader.js';

export const XLSX_MESSAGES = {
  refused: 'This spreadsheet is too large or unusual to open safely. Export a CSV from your bank instead.',
  noTable: "We couldn't find a table with dates and amounts in this spreadsheet. Export a CSV from your bank instead.",
  unreadable: "This spreadsheet couldn't be read. Save it as .xlsx or CSV and try again.",
} as const;

/** When the runner-up has at least this share of the top sheet's date rows, ask which sheet. */
export const CLOSE_SHARE = 0.8;

/** Rows that hold a date somewhere. */
export function dateRows(sheet: Sheet): number {
  return sheet.grid.filter((row) => row.some((c) => isDateCell(c))).length;
}

function fromSheet(sheet: Sheet): ImportOutcome {
  const table = importGrid(sheet.grid, 'xlsx');
  return table && table.rows.length > 0 ? { ok: true, table } : { ok: false, message: XLSX_MESSAGES.noTable };
}

/** Pick the sheet with the most date-like rows; ask when two are close. */
export function chooseSheet(sheets: readonly Sheet[]): ImportOutcome {
  const ranked = sheets
    .map((s) => ({ sheet: s, rows: dateRows(s) }))
    .filter((r) => r.rows > 0)
    .sort((a, b) => b.rows - a.rows);
  const top = ranked[0];
  if (!top) return { ok: false, message: XLSX_MESSAGES.noTable };
  const close = ranked.filter((r) => r.rows >= top.rows * CLOSE_SHARE);
  if (close.length < 2) return fromSheet(top.sheet);
  return {
    ok: true,
    choice: { kind: 'NeedsSheetChoice', sheets: close.map((r) => ({ name: r.sheet.name, rows: r.rows })) },
    pick: (name) => {
      const sheet = sheets.find((s) => s.name === name);
      return sheet ? fromSheet(sheet) : { ok: false, message: XLSX_MESSAGES.noTable };
    },
  };
}

/** Read an .xlsx or .xlsm statement. Never throws. */
export function readXlsx(data: ArrayBuffer): ImportOutcome {
  try {
    return chooseSheet(readWorkbook(new Uint8Array(data)));
  } catch (error) {
    return { ok: false, message: error instanceof ArchiveRefused ? XLSX_MESSAGES.refused : XLSX_MESSAGES.unreadable };
  }
}
