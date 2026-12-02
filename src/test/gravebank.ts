/**
 * gravebank.ts — a SYNTHETIC statement from the fictional "Gravebank Statement"
 * for tests and e2e. Every name, number and merchant is invented.
 *
 * The shape follows real exports: a header block (bank, owner, passport, birth
 * date, account and currency), a table whose header repeats on every page,
 * records that start with a date and a time, unsigned amounts, and descriptions
 * that wrap over 6–8 lines with volatile tokens and zero-width spaces.
 */

/** The fictional owner. Tests prove these never reach any output. */
export const OWNER = {
  name: 'Mortimer Hollowmere',
  passport: 'GV 7731904',
  birthDate: '1984-10-31',
  account: '20206000900012345678',
} as const;

export const HEADER_BLOCK: readonly string[] = [
  'Gravebank Statement',
  `Владелец счёта: ${OWNER.name}`,
  `Паспорт: ${OWNER.passport}`,
  `Дата рождения: ${OWNER.birthDate}`,
  `Счёт № ${OWNER.account} · UZS`,
  'Период: 2026-01-01 — 2026-06-30',
];

export const TABLE_HEADER: readonly string[] = ['Дата и время', 'Дата документа', '№ документа', 'Сумма', 'Назначение платежа'];

export interface GraveRecord {
  date: string;
  time: string;
  docNo: string;
  /** Unsigned, like "69599.00". */
  amount: string;
  /** The description, one entry per printed line. */
  lines: string[];
}

const ZW = '\u200B';
const MONTHS = ['01', '02', '03', '04', '05', '06'] as const;

function rrn(seed: number): string {
  return String(410000000000 + seed * 7919).slice(0, 12);
}

/** A card payment that names no merchant: only the merchant and terminal ids. */
function idOnlyPayment(month: string, i: number): GraveRecord {
  return {
    date: `2026-${month}-05`,
    time: `0${i % 9}:1${i % 6}:2${i % 7}`,
    docNo: `D${100 + i}`,
    amount: '69599.00',
    lines: [
      `Оплата${ZW} по карте 8600 **** **** 4417`,
      'по MID 000000010001882 в TID 10005551',
      `RRN ${rrn(i)}`,
      `файл UBCL_2026${month}05_00${i % 3}.xml`,
      `время 2026-${month}-05 0${i % 9}:1${i % 6}:2${i % 7}`,
      `статус: проведено${ZW}`,
      'канал: терминал',
    ],
  };
}

function namedPayment(month: string, i: number, name: string, amount: string, day: string): GraveRecord {
  return {
    date: `2026-${month}-${day}`,
    time: `1${i % 9}:0${i % 6}:00`,
    docNo: `N${200 + i}`,
    amount,
    lines: [
      `Оплата по карте ${name}`,
      'по MID 000000020007310 в TID 10007788',
      `RRN ${rrn(i + 50)}`,
      `файл UBCL_2026${month}${day}_01${i % 4}.xml`,
      `время 2026-${month}-${day} 1${i % 9}:0${i % 6}`,
      'статус: проведено',
    ],
  };
}

function incoming(month: string, i: number): GraveRecord {
  return {
    date: `2026-${month}-10`,
    time: '09:00:00',
    docNo: `P${300 + i}`,
    amount: '4500000.00',
    lines: [
      'Поступление заработной платы',
      'от ООО КРИПТОВАЯ ЛАВКА',
      `документ № ${7000 + i}`,
      `файл PAY_2026${month}10_0${i % 5}.xml`,
      `время 2026-${month}-10 09:00`,
      'назначение: зарплата',
    ],
  };
}

/** Six months of a statement: an id-only card payment (a Ghost), a named payment, a Vampire, salary, a refund. */
export function graveRecords(): GraveRecord[] {
  const out: GraveRecord[] = [];
  MONTHS.forEach((m, i) => {
    out.push(idOnlyPayment(m, i));
    out.push(namedPayment(m, i, 'GRIMBYTE CLOUD', '129900.00', '15'));
    out.push(namedPayment(m, i + 10, 'HAUNT AND STREAM', i < 3 ? '79900.00' : '99900.00', '20'));
    out.push(incoming(m, i));
  });
  out.push({
    date: '2026-03-18',
    time: '11:11:11',
    docNo: 'R900',
    amount: '129900.00',
    lines: ['Возврат оплаты по карте GRIMBYTE CLOUD', `RRN ${rrn(999)}`, 'файл UBCL_20260318_099.xml', 'время 2026-03-18 11:11', 'статус: проведено', 'канал: интернет'],
  });
  out.push({
    date: '2026-04-02',
    time: '08:30:00',
    docNo: 'Z901',
    amount: '250000.00',
    lines: ['Зачисление перевода', 'с карты 9860 **** **** 0042', `RRN ${rrn(1000)}`, 'файл P2P_20260402_001.xml', 'время 2026-04-02 08:30', 'статус: проведено'],
  });
  return out.sort((a, b) => (a.date + a.time < b.date + b.time ? -1 : 1));
}

/** One run of text on a page, y from the top. */
export interface TextRun {
  x: number;
  y: number;
  text: string;
  size: number;
}

export const PAGE = { width: 595, height: 842 } as const;
export const COLUMN_X = [40, 128, 196, 252, 318] as const;
const LINE = 10;
const SIZE = 8;

export interface LayoutOptions {
  /** Lines of table per page; a record may be split across a page break. Default 60. */
  linesPerPage?: number | readonly number[];
}

/**
 * Lay the statement out on pages: header block and table header on page 1, a
 * running head and the repeated table header on later pages, a footer on each.
 */
export function layoutStatement(records: readonly GraveRecord[], options: LayoutOptions = {}): TextRun[][] {
  const capacity = (page: number): number => {
    const c = options.linesPerPage ?? 60;
    return typeof c === 'number' ? c : (c[page % c.length] ?? 60);
  };
  const pages: TextRun[][] = [];
  let page: TextRun[] = [];
  let y = 0;
  let used = 0;
  const startPage = (): void => {
    page = [];
    pages.push(page);
    const n = pages.length;
    if (n === 1) HEADER_BLOCK.forEach((text, i) => page.push({ x: 40, y: 40 + i * 12, text, size: 9 }));
    else page.push({ x: 40, y: 30, text: `Gravebank Statement · стр. ${n}`, size: 8 });
    y = n === 1 ? 40 + HEADER_BLOCK.length * 12 + 16 : 56;
    TABLE_HEADER.forEach((text, i) => page.push({ x: COLUMN_X[i] ?? 0, y, text, size: SIZE }));
    y += LINE + 4;
    used = 0;
  };
  const endPage = (): void => {
    page.push({ x: 270, y: 830, text: `Страница ${pages.length}`, size: 7 });
  };
  startPage();
  for (const r of records) {
    r.lines.forEach((text, li) => {
      if (used >= capacity(pages.length - 1)) {
        endPage();
        startPage();
      }
      if (li === 0) {
        const cells = [`${r.date} ${r.time}`, r.date, r.docNo, r.amount];
        cells.forEach((c, ci) => page.push({ x: COLUMN_X[ci] ?? 0, y, text: c, size: SIZE }));
      }
      page.push({ x: COLUMN_X[4], y, text, size: SIZE });
      y += LINE;
      used += 1;
    });
  }
  endPage();
  return pages;
}

/** Width of a run in the synthetic font (every glyph 500/1000 em). */
export function runWidth(run: TextRun): number {
  return [...run.text].length * 0.5 * run.size;
}
