/**
 * xlsxReader.ts — sheets of an .xlsx/.xlsm workbook as text grids, read with
 * DOMParser. No SheetJS.
 *
 * Only cached values are read: a formula's <f> is ignored and its last saved
 * <v> is used; nothing is ever evaluated, and macros in an .xlsm are never
 * touched (vbaProject.bin is not even inflated).
 */
import type { Grid } from '../types.js';
import { cellRef, isDateFormat, numberText, serialToIso } from './cells.js';
import { safeUnzip } from './unzip.js';

export interface Sheet {
  name: string;
  grid: Grid;
}

const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const decoder = new TextDecoder('utf-8');

function xml(files: Record<string, Uint8Array>, path: string): Document | null {
  const bytes = files[path];
  if (!bytes) return null;
  const doc = new DOMParser().parseFromString(decoder.decode(bytes), 'application/xml');
  return doc.getElementsByTagName('parsererror').length > 0 ? null : doc;
}

/** Elements by local name, whatever prefix the writer used. */
function all(node: Document | Element, local: string): Element[] {
  return Array.from(node.getElementsByTagNameNS('*', local));
}

function first(node: Element, local: string): Element | undefined {
  return all(node, local)[0];
}

/** The text of a shared or inline string: its <t> runs, without phonetic guides. */
function stringText(si: Element): string {
  return all(si, 't')
    .filter((t) => t.parentElement?.localName !== 'rPh')
    .map((t) => t.textContent ?? '')
    .join('');
}

function sharedStrings(files: Record<string, Uint8Array>): string[] {
  const doc = xml(files, 'xl/sharedStrings.xml');
  return doc ? all(doc, 'si').map(stringText) : [];
}

interface Styles {
  /** cellXfs index → is a date format. */
  dateStyle: boolean[];
}

function styles(files: Record<string, Uint8Array>): Styles {
  const doc = xml(files, 'xl/styles.xml');
  if (!doc) return { dateStyle: [] };
  const custom = new Map<number, string>();
  for (const f of all(doc, 'numFmt')) custom.set(Number(f.getAttribute('numFmtId')), f.getAttribute('formatCode') ?? '');
  const cellXfs = all(doc, 'cellXfs')[0];
  const xfs = cellXfs ? Array.from(cellXfs.children).filter((e) => e.localName === 'xf') : [];
  return { dateStyle: xfs.map((xf) => isDateFormat(Number(xf.getAttribute('numFmtId') ?? '0'), custom)) };
}

function resolveTarget(target: string): string {
  const t = target.replace(/^\//, '');
  return t.startsWith('xl/') ? t : `xl/${t}`;
}

function cellValue(c: Element, shared: readonly string[], st: Styles, date1904: boolean): string {
  const type = c.getAttribute('t') ?? 'n';
  const v = first(c, 'v')?.textContent ?? '';
  switch (type) {
    case 's':
      return shared[Number(v)] ?? '';
    case 'inlineStr': {
      const is = first(c, 'is');
      return is ? stringText(is) : '';
    }
    case 'b':
      return v === '1' ? 'TRUE' : v === '0' ? 'FALSE' : '';
    case 'str':
      return v;
    case 'e':
      return '';
    case 'd':
      return v.replace('T', ' ').replace(/(\d{2}:\d{2}):\d{2}(\.\d+)?Z?$/, '$1').replace(/ 00:00$/, '');
    default: {
      if (v === '') return '';
      const style = Number(c.getAttribute('s') ?? '0');
      if (st.dateStyle[style]) return serialToIso(Number(v), date1904) ?? numberText(v);
      return numberText(v);
    }
  }
}

function sheetGrid(doc: Document, shared: readonly string[], st: Styles, date1904: boolean): Grid {
  const grid: Grid = [];
  all(doc, 'row').forEach((row, rowIndex) => {
    const r = Number(row.getAttribute('r') ?? String(rowIndex + 1)) - 1;
    const cells: string[] = [];
    Array.from(row.children)
      .filter((e) => e.localName === 'c')
      .forEach((c, i) => {
        const col = cellRef(c.getAttribute('r') ?? '')?.col ?? i;
        cells[col] = cellValue(c, shared, st, date1904);
      });
    grid[r] = Array.from(cells, (x) => x ?? '');
  });
  // Merged cells keep their value in the top-left cell only (the core joins continuation rows).
  return Array.from(grid, (row) => row ?? []);
}

/** Every worksheet of the workbook, in workbook order. Throws ArchiveRefused or Error. */
export function readWorkbook(data: Uint8Array): Sheet[] {
  const files = safeUnzip(data, (name) => name.endsWith('.xml') || name.endsWith('.rels'));
  const workbook = xml(files, 'xl/workbook.xml');
  if (!workbook) throw new Error('No workbook');
  const pr = all(workbook, 'workbookPr')[0];
  const date1904 = ['1', 'true'].includes(pr?.getAttribute('date1904') ?? '');
  const rels = xml(files, 'xl/_rels/workbook.xml.rels');
  const targets = new Map<string, string>();
  if (rels) for (const rel of all(rels, 'Relationship')) targets.set(rel.getAttribute('Id') ?? '', rel.getAttribute('Target') ?? '');
  const shared = sharedStrings(files);
  const st = styles(files);
  const sheets: Sheet[] = [];
  for (const s of all(workbook, 'sheet')) {
    const id = s.getAttributeNS(REL_NS, 'id') ?? s.getAttribute('r:id') ?? '';
    const target = targets.get(id);
    const doc = target ? xml(files, resolveTarget(target)) : null;
    if (doc) sheets.push({ name: s.getAttribute('name') ?? 'Sheet', grid: sheetGrid(doc, shared, st, date1904) });
  }
  return sheets;
}
