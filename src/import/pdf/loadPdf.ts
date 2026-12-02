/**
 * loadPdf.ts — the browser PDF reader. Imported lazily by readFile.ts, so
 * pdf.js and its worker are only loaded when a .pdf is chosen.
 *
 * The worker is a same-origin asset of this build (worker-src falls back to
 * default-src 'self'); connect-src 'none' stays: pdf.js gets the bytes from an
 * ArrayBuffer and is told not to fetch fonts, CMaps or anything else.
 */
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { importGrid } from '../buildTable.js';
import type { ImportOutcome } from '../types.js';
import { extractPdfPages } from './extract.js';
import { hasTextLayer, reconstructTable } from './reconstruct.js';

export const PDF_MESSAGES = {
  scanned: 'This PDF is a scanned image. Export a CSV or a text PDF from your bank.',
  noTable: "We couldn't find a table with dates and amounts in this PDF. Export a CSV from your bank instead.",
  unreadable: "This PDF couldn't be read. It may be damaged or password-protected. Export a CSV from your bank instead.",
} as const;

/** Read a PDF statement into a table. Never throws. */
export async function readPdf(data: ArrayBuffer): Promise<ImportOutcome> {
  try {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    const pages = await extractPdfPages(pdfjs, data);
    if (!hasTextLayer(pages)) return { ok: false, message: PDF_MESSAGES.scanned };
    const rebuilt = reconstructTable(pages);
    const table = rebuilt ? importGrid(rebuilt.grid, 'pdf', rebuilt.block) : null;
    if (!table || table.rows.length === 0) return { ok: false, message: PDF_MESSAGES.noTable };
    return { ok: true, table };
  } catch {
    return { ok: false, message: PDF_MESSAGES.unreadable };
  }
}
