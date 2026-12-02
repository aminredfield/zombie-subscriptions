/**
 * extract.ts — positioned text from a PDF with pdf.js. The pdf.js module is
 * passed in (the browser loads it lazily; tests use its Node build), so this
 * file has no import of pdfjs-dist.
 *
 * Hardening: data from an ArrayBuffer (never a URL), isEvalSupported false, no
 * font faces, no system fonts, no CMap or standard-font URLs, so nothing is
 * fetched and nothing is evaluated. verbosity 0 keeps pdf.js's own warnings quiet.
 */
import type { PdfTextItem } from './reconstruct.js';

interface TextItemLike {
  str: string;
  transform: number[];
  width: number;
}

interface PageLike {
  getViewport(params: { scale: number }): { height: number };
  getTextContent(): Promise<{ items: ReadonlyArray<TextItemLike | { type: string }> }>;
  cleanup(): unknown;
}

interface DocumentLike {
  numPages: number;
  getPage(pageNumber: number): Promise<PageLike>;
  destroy(): Promise<void>;
}

/** The part of pdf.js this reader uses. */
export interface PdfjsLike {
  getDocument(src: {
    data: Uint8Array;
    isEvalSupported: boolean;
    disableFontFace: boolean;
    useSystemFonts: boolean;
    useWorkerFetch: boolean;
    stopAtErrors: boolean;
    verbosity: number;
  }): { promise: Promise<DocumentLike> };
}

/** At most this many pages are read (a statement for a year is far fewer). */
export const MAX_PAGES = 500;

function isTextItem(item: TextItemLike | { type: string }): item is TextItemLike {
  return 'str' in item;
}

/** Every page's text items, with y measured from the top of the page. */
export async function extractPdfPages(pdfjs: PdfjsLike, data: ArrayBuffer): Promise<PdfTextItem[][]> {
  const task = pdfjs.getDocument({
    data: new Uint8Array(data),
    isEvalSupported: false,
    disableFontFace: true,
    useSystemFonts: false,
    useWorkerFetch: false,
    stopAtErrors: false,
    verbosity: 0,
  });
  const doc = await task.promise;
  try {
    const pages: PdfTextItem[][] = [];
    const count = Math.min(doc.numPages, MAX_PAGES);
    for (let n = 1; n <= count; n++) {
      const page = await doc.getPage(n);
      const height = page.getViewport({ scale: 1 }).height;
      const content = await page.getTextContent();
      pages.push(
        content.items.filter(isTextItem).map((it) => ({
          str: it.str,
          x: it.transform[4] ?? 0,
          y: height - (it.transform[5] ?? 0),
          width: it.width,
        })),
      );
      page.cleanup();
    }
    return pages;
  } finally {
    await doc.destroy();
  }
}
