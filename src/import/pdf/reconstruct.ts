/**
 * reconstruct.ts — rebuild a statement table from positioned PDF text. Pure.
 *
 * The table header is a **band**: every text line from the first header label
 * down to the first data row. Real exports set labels on two lines
 * ("Дата и время" / "операции") with one-line labels centred between them, so
 * the band's text is clustered into columns by x overlap and each column's
 * lines are joined top to bottom ("Дата и время операции"). Column bounds come
 * from those clusters. Data cells go to the nearest column start; a text item
 * that spans a column bound is split, so cells never merge across columns.
 *
 * Lines above the band on page 1 are the header block (kept aside only for the
 * currency); lines above the repeated band on later pages are running heads and
 * are dropped. A line whose first column holds a date starts a record; other
 * lines continue it (the shared core joins them). A line far below the table
 * (footer, page number) is dropped.
 */
import { isAmountCell, isDateCell, isHeaderRow } from '../headerRow.js';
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
const SPLIT_SLACK = 2;
const FOOTER_GAP = 3;
/** Largest vertical step between two lines of one header band (page 1). */
const BAND_GAP = 14;
/** Extra height allowed when finding the repeated band on a later page. */
const BAND_SLACK = 3;

interface Line {
  y: number;
  items: PdfTextItem[];
}

interface Segment {
  x0: number;
  x1: number;
  y: number;
  text: string;
}

interface Column {
  x0: number;
  x1: number;
  label: string;
}

interface Band {
  start: number;
  end: number;
  columns: Column[];
  height: number;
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

/** Neighbouring items with a small gap form one segment ("Дата" + "и" + "время"). */
function segments(line: Line): Segment[] {
  const out: Segment[] = [];
  for (const it of line.items) {
    const last = out[out.length - 1];
    if (last && it.x - last.x1 <= CELL_GAP) {
      last.text = `${last.text} ${it.str.trim()}`;
      last.x1 = Math.max(last.x1, it.x + it.width);
    } else {
      out.push({ x0: it.x, x1: it.x + it.width, y: line.y, text: it.str.trim() });
    }
  }
  return out;
}

const HEADER_WORD = /(date|дата|sana|time|время|amount|сумма|summa|description|описание|назначение|details|детали|document|документ|номер|№|debit|credit|дебет|кредит|приход|расход|currency|валюта|balance|остаток)/i;

/** A line that could be part of a header: some header word, and no values (dates, numbers, years). */
function headerish(line: Line): boolean {
  const texts = segments(line).map((s) => s.text);
  if (texts.some((t) => isDateCell(t) || isAmountCell(t) || /\d{4}/.test(t))) return false;
  return texts.some((t) => HEADER_WORD.test(t));
}

/** True when the line starts a record: its leftmost text is a date. */
function isDataLine(line: Line): boolean {
  return isDateCell(line.items[0]?.str ?? '');
}

/**
 * The band's text clustered into columns by x overlap; each column's lines
 * joined top to bottom, left to right within a line.
 */
function cluster(lines: readonly Line[]): Column[] {
  const segs = lines.flatMap(segments).sort((a, b) => a.x0 - b.x0);
  const groups: Array<{ x0: number; x1: number; segs: Segment[] }> = [];
  for (const s of segs) {
    const last = groups[groups.length - 1];
    if (last && s.x0 <= last.x1) {
      last.x1 = Math.max(last.x1, s.x1);
      last.segs.push(s);
    } else {
      groups.push({ x0: s.x0, x1: s.x1, segs: [s] });
    }
  }
  return groups.map((g) => ({
    x0: g.x0,
    x1: g.x1,
    label: [...g.segs]
      .sort((a, b) => a.y - b.y || a.x0 - b.x0)
      .map((s) => s.text)
      .join(' '),
  }));
}

/**
 * The header band of a page: from the first header-ish line down to the first
 * data row. On page 1 the band ends at a vertical gap over BAND_GAP; on later
 * pages it is as tall as page 1's band (so continuation lines below a repeated
 * header are never taken for labels). Null when the page has no header.
 */
function findBand(lines: readonly Line[], maxHeight?: number, columns?: number): Band | null {
  for (let h = 0; h < lines.length; h++) {
    const top = lines[h];
    if (!top || !headerish(top)) continue;
    let end = h + 1;
    while (end < lines.length) {
      const next = lines[end];
      const prev = lines[end - 1];
      if (!next || !prev || isDataLine(next) || (!headerish(next) && !onlyWords(next))) break;
      if (maxHeight !== undefined ? next.y - top.y > maxHeight + BAND_SLACK : next.y - prev.y > BAND_GAP) break;
      end += 1;
    }
    const cols = cluster(lines.slice(h, end));
    if (!isHeaderRow(cols.map((c) => c.label))) continue;
    if (columns !== undefined && cols.length !== columns) continue;
    const last = lines[end - 1] ?? top;
    return { start: h, end, columns: cols, height: last.y - top.y };
  }
  return null;
}

/** A second label line ("операции", "транзакции"): words only, no values. */
function onlyWords(line: Line): boolean {
  return segments(line).every((s) => !/\d/.test(s.text));
}

/** An item cut into its words when it reaches over a column bound (some writers emit one run per line). */
function pieces(item: PdfTextItem, starts: readonly number[]): PdfTextItem[] {
  const right = item.x + item.width;
  const crosses = starts.some((s) => s > item.x + SPLIT_SLACK && s < right - SPLIT_SLACK);
  if (!crosses || !/\s/.test(item.str.trim())) return [item];
  const chars = [...item.str];
  const per = chars.length > 0 ? item.width / chars.length : 0;
  const out: PdfTextItem[] = [];
  let offset = 0;
  for (const part of item.str.split(/(\s+)/)) {
    const len = [...part].length;
    if (part.trim() !== '') out.push({ str: part, x: item.x + offset * per, y: item.y, width: len * per });
    offset += len;
  }
  return out;
}

/** The column whose start is nearest to x. */
function nearest(x: number, starts: readonly number[]): number {
  let best = 0;
  starts.forEach((s, i) => {
    if (Math.abs(x - s) < Math.abs(x - (starts[best] ?? 0))) best = i;
  });
  return best;
}

/** One cell per column; every word goes to the column whose start is nearest. */
function assign(line: Line, starts: readonly number[]): string[] {
  const cells = starts.map(() => '');
  for (const it of line.items.flatMap((i) => pieces(i, starts))) {
    const col = nearest(it.x, starts);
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

const lineText = (l: Line): string => segments(l).map((s) => s.text).join(' ');

/** The table, or null when no page has a header. */
export function reconstructTable(pages: readonly (readonly PdfTextItem[])[]): Reconstructed | null {
  let first: Band | null = null;
  let starts: number[] = [];
  const block: string[] = [];
  const grid: Grid = [];

  for (const [pageIndex, items] of pages.entries()) {
    const lines = toLines(items);
    const band: Band | null = first ? findBand(lines, first.height, first.columns.length) : findBand(lines);
    if (!first) {
      if (!band) {
        if (pageIndex === 0) block.push(...lines.map(lineText));
        continue;
      }
      if (pageIndex === 0) block.push(...lines.slice(0, band.start).map(lineText));
      first = band;
      starts = band.columns.map((c) => c.x0);
      grid.push(band.columns.map((c) => c.label));
    }
    // Lines after this page's band (or every line, when the header does not repeat).
    const body = band ? lines.slice(band.end) : lines;
    const gaps = body.slice(1).map((l, i) => l.y - (body[i]?.y ?? l.y)).filter((g) => g > 0);
    const pitch = median(gaps);
    let prevY: number | null = null;
    let outside = false;
    for (const line of body) {
      const cells = assign(line, starts);
      const startsRecord = isDateCell(cells[0] ?? '');
      if (startsRecord) outside = false;
      else if (prevY !== null && line.y - prevY > FOOTER_GAP * pitch) outside = true;
      prevY = line.y;
      if (!outside) grid.push(cells);
    }
  }
  return first ? { grid, block } : null;
}
