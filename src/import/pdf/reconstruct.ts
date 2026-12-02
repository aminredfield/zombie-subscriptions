/**
 * reconstruct.ts — rebuild a statement table from positioned PDF text. Pure.
 *
 * Column bounds come from the header's x-positions. Lines above the header on
 * page 1 are the header block (kept aside only for the currency); lines above
 * the repeated header on later pages are running heads and are dropped. A line
 * whose first column holds a date starts a record; other lines continue it (the
 * shared core joins them). A line far below the table (footer, page number) is
 * dropped.
 */
import { isDateCell, isHeaderRow } from '../headerRow.js';
import type { Grid } from '../types.js';

/** One run of text on a page. y grows downwards (top of page = 0). */
export interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

export interface Reconstructed {
  /** Header row first, then one row per text line of the table. */
  grid: Grid;
  /** The header block's lines (page 1, above the header). Currency only. */
  block: string[];
}

const LINE_TOLERANCE = 2.5;
const CELL_GAP = 4;
const COLUMN_SLACK = 6;
const FOOTER_GAP = 3;

interface Line {
  y: number;
  items: PdfTextItem[];
}

/** Items grouped into lines by y, each line sorted by x. Blank items dropped. */
export function toLines(items: readonly PdfTextItem[]): Line[] {
  const sorted = items.filter((i) => i.str.trim() !== '').sort((a, b) => a.y - b.y || a.x - b.x);
  const lines: Line[] = [];
  for (const item of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(item.y - last.y) <= LINE_TOLERANCE) last.items.push(item);
    else lines.push({ y: item.y, items: [item] });
  }
  for (const l of lines) l.items.sort((a, b) => a.x - b.x);
  return lines;
}

/** Neighbouring items with a small gap form one cell ("Дата" + "и" + "время"). */
function mergeCells(items: readonly PdfTextItem[]): Array<{ x: number; text: string }> {
  const cells: Array<{ x: number; end: number; text: string }> = [];
  for (const it of items) {
    const last = cells[cells.length - 1];
    if (last && it.x - last.end <= CELL_GAP) {
      last.text = `${last.text} ${it.str.trim()}`;
      last.end = it.x + it.width;
    } else {
      cells.push({ x: it.x, end: it.x + it.width, text: it.str.trim() });
    }
  }
  return cells.map(({ x, text }) => ({ x, text }));
}

function lineCells(line: Line): string[] {
  return mergeCells(line.items).map((c) => c.text);
}

/** Put each item in the last column that starts at or before it. */
function assign(line: Line, starts: readonly number[]): string[] {
  const cells = starts.map(() => '');
  for (const it of line.items) {
    let col = 0;
    starts.forEach((s, i) => {
      if (it.x + COLUMN_SLACK >= s) col = i;
    });
    const text = it.str.trim();
    cells[col] = cells[col] ? `${cells[col]} ${text}` : text;
  }
  return cells;
}

function median(values: number[]): number {
  if (values.length === 0) return 12;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 12;
}

/** True when no page has any text (a scanned image). */
export function hasTextLayer(pages: readonly (readonly PdfTextItem[])[]): boolean {
  return pages.some((p) => p.some((i) => i.str.trim() !== ''));
}

/** The table, or null when no page has a header row. */
export function reconstructTable(pages: readonly (readonly PdfTextItem[])[]): Reconstructed | null {
  const pageLines = pages.map(toLines);
  let starts: number[] | null = null;
  let header: string[] = [];
  const block: string[] = [];
  const grid: Grid = [];

  for (const [pageIndex, lines] of pageLines.entries()) {
    const h = lines.findIndex((l) => isHeaderRow(lineCells(l)));
    if (starts === null) {
      if (h < 0) {
        if (pageIndex === 0) block.push(...lines.map((l) => lineCells(l).join(' ')));
        continue;
      }
      if (pageIndex === 0) block.push(...lines.slice(0, h).map((l) => lineCells(l).join(' ')));
      const cells = mergeCells(lines[h]?.items ?? []);
      starts = cells.map((c) => c.x);
      header = cells.map((c) => c.text);
      grid.push(header);
    }
    const colStarts: number[] = starts;
    // Lines after this page's header (or every line, when the header does not repeat).
    const body = h >= 0 ? lines.slice(h + 1) : lines;
    const gaps = body.slice(1).map((l, i) => l.y - (body[i]?.y ?? l.y)).filter((g) => g > 0);
    const pitch = median(gaps);
    let prevY: number | null = null;
    let outside = false;
    for (const line of body) {
      const cells = assign(line, colStarts);
      const startsRecord = isDateCell(cells[0] ?? '');
      if (startsRecord) outside = false;
      else if (prevY !== null && line.y - prevY > FOOTER_GAP * pitch) outside = true;
      prevY = line.y;
      if (!outside) grid.push(cells);
    }
  }
  return starts === null ? null : { grid, block };
}
