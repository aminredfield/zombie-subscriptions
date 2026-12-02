/**
 * gravebankBand.ts — the SYNTHETIC Gravebank statement laid out like a real
 * export whose table header is a band of two-line labels:
 *
 *   "Дата и время" / "операции"   x 60   (two lines)
 *   "Дата документа"              x 133  (one line, vertically centred)
 *   "Номер" / "документа"         x 210  (two lines)
 *   "Сумма" / "транзакции"        x 275  (two lines)
 *   "Назначение платежа"          x 340  (one line, vertically centred)
 *
 * On a page without a header block the labels sit at y 58..76 (top of box),
 * the first record at y 94; the record's time is on its second line, under the
 * date; the description wraps over 6–8 lines. The header repeats on every page.
 * y values here are baselines from the top of the page, as pdf.js reports them.
 */
import { HEADER_BLOCK, graveRecords, type GraveRecord, type TextRun } from './gravebank.js';

const SIZE = 8;
const PITCH = 9;
const RECORD_GAP = 4;
const PAGE_BOTTOM = 790;
const X = { date: 60, docDate: 133, docNo: 210, amount: 275, desc: 340 } as const;
/** Amounts this long or longer ("4500000.00", "12000000.00") wrap their last character. */
export const WRAP_AMOUNT_AT = 10;

/** The full labels the reader must rebuild from the band. */
export const BAND_LABELS = ['Дата и время операции', 'Дата документа', 'Номер документа', 'Сумма транзакции', 'Назначение платежа'] as const;

/** The header band with its top-of-box at `top` (58 on a page without the header block). */
function band(top: number): TextRun[] {
  const first = top + 8; // baseline of a first line (box top..top+8)
  const centred = top + 13; // a one-line label centred between the two lines
  const second = top + 18; // baseline of a second line (box top+10..top+18)
  return [
    { x: X.date, y: first, text: 'Дата и время', size: SIZE },
    { x: X.date, y: second, text: 'операции', size: SIZE },
    { x: X.docDate, y: centred, text: 'Дата документа', size: SIZE },
    { x: X.docNo, y: first, text: 'Номер', size: SIZE },
    { x: X.docNo, y: second, text: 'документа', size: SIZE },
    { x: X.amount, y: first, text: 'Сумма', size: SIZE },
    { x: X.amount, y: second, text: 'транзакции', size: SIZE },
    { x: X.desc, y: centred, text: 'Назначение платежа', size: SIZE },
  ];
}

const dotted = (iso: string): string => iso.split('-').reverse().join('.');

/** An 8-digit document number, like "37588083". */
export const docNumber = (i: number): string => String(37588083 + i * 1117);

export interface BandLayoutOptions {
  /** Lines of table per page (records may split across pages). Default: as many as fit. */
  linesPerPage?: number | readonly number[];
}

/** The Gravebank records plus one large deposit whose amount (12000000.00) wraps in this layout. */
export function bandRecords(): GraveRecord[] {
  const extra: GraveRecord = {
    date: '2026-05-25',
    time: '10:20:30',
    docNo: 'B1',
    amount: '12000000.00',
    lines: [
      'Поступление средств по договору',
      'от ООО КРИПТОВАЯ ЛАВКА',
      'документ № 9100',
      'файл PAY_20260525_009.xml',
      'время 2026-05-25 10:20',
      'назначение: оплата по договору',
    ],
  };
  return [...graveRecords(), extra].sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
}

/** Lay the records out with the two-line header band on every page. */
export function layoutBandStatement(records: readonly GraveRecord[] = bandRecords(), options: BandLayoutOptions = {}): TextRun[][] {
  const pages: TextRun[][] = [];
  let page: TextRun[] = [];
  let y = 0;
  let used = 0;
  const capacity = (): number => {
    const c = options.linesPerPage;
    if (c === undefined) return Infinity;
    return typeof c === 'number' ? c : (c[(pages.length - 1) % c.length] ?? Infinity);
  };
  const startPage = (): void => {
    page = [];
    pages.push(page);
    const n = pages.length;
    let top = 58;
    if (n === 1) {
      HEADER_BLOCK.forEach((text, i) => page.push({ x: 60, y: 24 + i * 11, text, size: 9 }));
      top = 24 + HEADER_BLOCK.length * 11 + 20;
    } else {
      page.push({ x: 60, y: 30, text: `Gravebank Statement · стр. ${n}`, size: 8 });
    }
    page.push(...band(top));
    y = top + 36 + 8; // first record: box top at top + 36 (94 when top is 58), baseline 8 below
    used = 0;
  };
  const endPage = (): void => {
    page.push({ x: 270, y: 830, text: `Страница ${pages.length}`, size: 7 });
  };
  startPage();
  records.forEach((r, ri) => {
    r.lines.forEach((text, li) => {
      if (y > PAGE_BOTTOM || used >= capacity()) {
        endPage();
        startPage();
      }
      // Like the real export, a long amount wraps its last character onto the next line, same x.
      const wraps = r.amount.length >= WRAP_AMOUNT_AT;
      if (li === 0) {
        page.push({ x: X.date, y, text: r.date, size: SIZE });
        page.push({ x: X.docDate, y, text: dotted(r.date), size: SIZE });
        page.push({ x: X.docNo, y, text: docNumber(ri), size: SIZE });
        page.push({ x: X.amount, y, text: wraps ? r.amount.slice(0, -1) : r.amount, size: SIZE });
      }
      if (li === 1) {
        page.push({ x: X.date, y, text: r.time, size: SIZE });
        if (wraps) page.push({ x: X.amount, y, text: r.amount.slice(-1), size: SIZE });
      }
      page.push({ x: X.desc, y, text, size: SIZE });
      y += PITCH;
      used += 1;
    });
    y += RECORD_GAP;
  });
  endPage();
  return pages;
}
