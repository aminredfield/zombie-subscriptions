import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  answerQuestion,
  backToHunt,
  beginSession,
  finishParsing,
  openReport,
  phase,
  question,
  resetSession,
  skippedRows,
} from './parseSession.js';
import { charges, monsters } from './monsterStore.js';
import demoCsv from '../fixtures/demo-statement.SYNTHETIC.csv?raw';

const HEADER = 'Date,Description,Amount\n';
const MONTHLY = [
  '2026-01-15,VEXA PLAY,-12.99',
  '2026-02-15,VEXA PLAY,-12.99',
  '2026-03-15,VEXA PLAY,-12.99',
].join('\n');

describe('parse session', () => {
  beforeEach(() => {
    resetSession();
  });

  it('starts on the landing screen', () => {
    expect(phase.value).toBe('landing');
    expect(question.value).toBeNull();
  });

  it('the demo statement goes to the walk, then the graveyard', () => {
    beginSession(demoCsv);
    expect(phase.value).toBe('parsing');
    expect(charges.value.length).toBeGreaterThan(0);
    finishParsing();
    expect(phase.value).toBe('hunt');
  });

  it('every charge from the demo starts dormant', () => {
    beginSession(demoCsv);
    expect(monsters.value.every((m) => m.state === 'dormant')).toBe(true);
  });

  it('finishParsing does nothing outside the walk', () => {
    finishParsing();
    expect(phase.value).toBe('landing');
  });

  it('a statement with no recurring charge still reaches the graveyard (empty state)', () => {
    beginSession(`${HEADER}2026-01-15,ONE OFF,-5.00\n`);
    finishParsing();
    expect(phase.value).toBe('hunt');
    expect(charges.value).toHaveLength(0);
  });

  describe('parser questions become dialogs, never guesses', () => {
    it('asks for a column mapping, then continues with the answer', () => {
      beginSession('Foo,Bar,Baz\n2026-01-15,VEXA PLAY,-12.99\n2026-02-15,VEXA PLAY,-12.99\n');
      expect(phase.value).toBe('questions');
      expect(question.value?.kind).toBe('NeedsColumnMapping');
      answerQuestion({ columnMap: { date: 0, description: 1, amount: 2 } });
      expect(question.value).toBeNull();
      expect(phase.value).toBe('parsing');
    });

    it('asks for the date format when it is ambiguous, with the example read both ways', () => {
      beginSession(`${HEADER}01/09/2026,VEXA PLAY,-12.99\n03/07/2026,VEXA PLAY,-12.99\n`);
      expect(question.value).toMatchObject({
        kind: 'NeedsDateFormatChoice',
        exampleRaw: '01/09/2026',
        exampleAsDayFirst: '1 September 2026',
        exampleAsMonthFirst: '9 January 2026',
      });
      answerQuestion({ dateFormat: 'DD/MM/YYYY' });
      expect(phase.value).toBe('parsing');
    });

    it('asks whether all-positive amounts are money spent', () => {
      beginSession(`${HEADER}${MONTHLY.replace(/-/g, '')}\n`.replace(/2026(\d\d)(\d\d)/g, '2026-$1-$2'));
      expect(question.value?.kind).toBe('NeedsSignChoice');
      answerQuestion({ amountSign: 'negate' });
      expect(phase.value).toBe('parsing');
      expect(charges.value[0]?.latestAmount).toBe(-1299);
    });

    it('answers accumulate: a second question can follow the first', () => {
      beginSession('Foo,Bar,Baz\n01/09/2026,VEXA PLAY,12.99\n03/07/2026,VEXA PLAY,12.99\n');
      expect(question.value?.kind).toBe('NeedsColumnMapping');
      answerQuestion({ columnMap: { date: 0, description: 1, amount: 2 } });
      expect(question.value?.kind).toBe('NeedsDateFormatChoice');
      answerQuestion({ dateFormat: 'DD/MM/YYYY' });
      expect(question.value?.kind).toBe('NeedsSignChoice');
      answerQuestion({ amountSign: 'negate' });
      expect(phase.value).toBe('parsing');
      expect(question.value).toBeNull();
    });

    it('ignores answers when no question is open', () => {
      answerQuestion({ amountSign: 'negate' });
      expect(phase.value).toBe('landing');
    });
  });

  describe('row errors', () => {
    it('reports skipped rows with line number and reason', () => {
      beginSession(`${HEADER}${MONTHLY}\nnot-a-date,VEXA PLAY,-12.99\n`);
      expect(skippedRows.value).toHaveLength(1);
      expect(skippedRows.value[0]?.sourceLine).toBe(5);
      expect(skippedRows.value[0]?.reason).toMatch(/date/i);
    });

    it('has no skipped rows for a clean statement', () => {
      beginSession(`${HEADER}${MONTHLY}\n`);
      expect(skippedRows.value).toHaveLength(0);
    });
  });

  describe('report', () => {
    it('opens only from the graveyard and returns to it', () => {
      openReport();
      expect(phase.value).toBe('landing');
      beginSession(demoCsv);
      finishParsing();
      openReport();
      expect(phase.value).toBe('report');
      backToHunt();
      expect(phase.value).toBe('hunt');
    });
  });

  describe('reset', () => {
    it('forgets the hunt, the questions and the skipped rows', () => {
      beginSession(`${HEADER}${MONTHLY}\nnot-a-date,VEXA PLAY,-12.99\n`);
      resetSession();
      expect(phase.value).toBe('landing');
      expect(charges.value).toHaveLength(0);
      expect(skippedRows.value).toHaveLength(0);
      expect(question.value).toBeNull();
    });

    it('does not keep the statement: an answer after reset cannot revive it', () => {
      beginSession('Foo,Bar,Baz\n2026-01-15,VEXA PLAY,-12.99\n');
      resetSession();
      answerQuestion({ columnMap: { date: 0, description: 1, amount: 2 } });
      expect(phase.value).toBe('landing');
      expect(charges.value).toHaveLength(0);
    });
  });

  describe('privacy', () => {
    it('never touches web storage or IndexedDB', () => {
      const setItem = vi.spyOn(Storage.prototype, 'setItem');
      const getItem = vi.spyOn(Storage.prototype, 'getItem');
      beginSession(demoCsv);
      finishParsing();
      expect(setItem).not.toHaveBeenCalled();
      expect(getItem).not.toHaveBeenCalled();
      setItem.mockRestore();
      getItem.mockRestore();
    });

    it('never writes to the URL', () => {
      const before = window.location.href;
      const push = vi.spyOn(window.history, 'pushState');
      const replace = vi.spyOn(window.history, 'replaceState');
      beginSession(demoCsv);
      finishParsing();
      expect(push).not.toHaveBeenCalled();
      expect(replace).not.toHaveBeenCalled();
      expect(window.location.href).toBe(before);
      push.mockRestore();
      replace.mockRestore();
    });

    it('never logs to the console', () => {
      const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
        vi.spyOn(console, m).mockImplementation(() => undefined),
      );
      beginSession(demoCsv);
      finishParsing();
      for (const s of spies) expect(s).not.toHaveBeenCalled();
      for (const s of spies) s.mockRestore();
    });
  });
});
