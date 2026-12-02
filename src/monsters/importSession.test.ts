import { describe, it, expect, beforeEach } from 'vitest';
import {
  answerDirection,
  answerQuestion,
  answerSheet,
  beginImport,
  beginImportOutcome,
  phase,
  question,
  resetSession,
} from './parseSession.js';
import { monsters } from './monsterStore.js';
import { importGrid } from '../import/buildTable.js';
import type { ImportedTable } from '../import/types.js';
import { HEADER_BLOCK, OWNER, TABLE_HEADER, graveRecords } from '../test/gravebank.js';

function gravebankTable(header: readonly string[] = TABLE_HEADER): ImportedTable {
  const grid = [...HEADER_BLOCK.map((l) => [l]), [...header]];
  for (const r of graveRecords()) {
    r.lines.forEach((line, i) => grid.push(i === 0 ? [`${r.date} ${r.time}`, r.date, r.docNo, r.amount, line] : ['', '', '', '', line]));
  }
  const table = importGrid(grid, 'pdf');
  if (!table) throw new Error('no table');
  return table;
}

beforeEach(() => resetSession());

describe('importing a PDF/Excel table', () => {
  it('unsigned amounts: asks which groups are money paid, with payment groups preselected', () => {
    beginImport(gravebankTable());
    expect(phase.value).toBe('questions');
    const q = question.value;
    if (q?.kind !== 'NeedsDirectionChoice') throw new Error(`asked ${q?.kind ?? 'nothing'}`);
    expect(q.groups.map((g) => `${g.key} · ${g.count}`)).toEqual([
      'Оплата по карте · 18',
      'Поступление · 6',
      'Возврат оплаты · 1',
      'Зачисление · 1',
    ]);
    expect(q.groups.filter((g) => g.preselected).map((g) => g.key)).toEqual(['Оплата по карте']);
  });

  it('after the answer the hunt starts with the id-only card payment as a Ghost', () => {
    beginImport(gravebankTable());
    answerDirection(['Оплата по карте']);
    expect(phase.value).toBe('parsing');
    const ghost = monsters.value.find((m) => m.types.includes('Ghost'));
    expect(ghost?.name).toBe('Card payment · merchant …1882');
    expect(monsters.value.find((m) => m.name === 'Grimbyte Cloud')).toBeDefined();
    // Money in is never a charge.
    expect(monsters.value.some((m) => /заработной|Поступление/i.test(m.name))).toBe(false);
  });

  it('the header block never reaches the session state', () => {
    beginImport(gravebankTable());
    answerDirection(['Оплата по карте']);
    const state = JSON.stringify(monsters.value);
    for (const secret of [OWNER.name, OWNER.passport, OWNER.birthDate, OWNER.account]) expect(state).not.toContain(secret);
  });

  it('unknown columns go through the existing column-mapping dialog', () => {
    beginImport(gravebankTable(['Когда', 'Док. дата', 'Номер', 'Деньги', 'Текст']));
    const q = question.value;
    expect(q?.kind).toBe('NeedsColumnMapping');
    if (q?.kind !== 'NeedsColumnMapping') return;
    expect(q.headerCells).toEqual(['Когда', 'Док. дата', 'Номер', 'Деньги', 'Текст', 'Currency']);
    answerQuestion({ columnMap: { date: 0, amount: 3, description: 4, currency: 5 } });
    expect(question.value?.kind).toBe('NeedsDirectionChoice');
  });

  it('a sheet question comes first and the picked sheet carries on', () => {
    const table = gravebankTable();
    beginImportOutcome({
      ok: true,
      choice: { kind: 'NeedsSheetChoice', sheets: [{ name: 'Card', rows: 20 }, { name: 'Savings', rows: 18 }] },
      pick: (name) => (name === 'Card' ? { ok: true, table } : { ok: false, message: 'no' }),
    });
    expect(question.value?.kind).toBe('NeedsSheetChoice');
    answerSheet('Card');
    expect(question.value?.kind).toBe('NeedsDirectionChoice');
  });
});
