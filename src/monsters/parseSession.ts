/**
 * parseSession.ts
 * The path from statement text to a hunt: phases, parser questions and the
 * options they accumulate. Statement text lives in a module variable for the
 * time it is needed and is dropped as soon as parsing succeeds. Nothing is
 * stored, logged or written to the URL.
 */

import { signal } from '@preact/signals';
import { detectAll } from '../detection/detectAll.js';
import { parseCsv, type ParseOptions } from '../parser/parseCsv.js';
import type {
  NeedsColumnMapping,
  NeedsDateFormatChoice,
  NeedsSignChoice,
  ParseError,
} from '../parser/types.js';
import { resetHunt, startHunt } from './monsterStore.js';
import { detectColumns, isNeedsColumnMapping } from '../parser/detectColumns.js';
import { directionGroups, initialColumnMap, tableToCsv } from '../import/buildTable.js';
import type { ImportedTable, ImportOutcome, NeedsDirectionChoice, NeedsSheetChoice } from '../import/types.js';

export type Phase = 'landing' | 'parsing' | 'questions' | 'hunt' | 'report';

export type Question =
  | NeedsColumnMapping
  | NeedsDateFormatChoice
  | NeedsSignChoice
  | NeedsDirectionChoice
  | NeedsSheetChoice;

export const phase = signal<Phase>('landing');

/** The parser question waiting for an answer, if any. */
export const question = signal<Question | null>(null);

/** Rows the parser could not read: line number and reason, never the row text. */
export const skippedRows = signal<readonly ParseError[]>([]);

let statementText = '';
let options: ParseOptions = {};
/** A PDF or Excel statement, kept as a table (never as the header block) while questions are open. */
let table: ImportedTable | null = null;
/** Leading-word groups the user marked as money paid (unsigned PDF/Excel tables). */
let outflow: ReadonlySet<string> | null = null;
/** Picks a sheet when the Excel reader asked which one. */
let pickSheet: ((name: string) => ImportOutcome) | null = null;

/** The column map for an imported table: the user's, the core's guess, or the parser's own detection. */
function tableColumnMap(t: ImportedTable): ParseOptions['columnMap'] {
  if (options.columnMap) return options.columnMap;
  const guess = initialColumnMap(t);
  if (guess) return guess;
  const header = t.currency !== '' ? [...t.header, 'Currency'] : t.header;
  const detected = detectColumns(header);
  return isNeedsColumnMapping(detected) ? undefined : detected;
}

function runTable(t: ImportedTable): void {
  const columnMap = tableColumnMap(t);
  if (columnMap) options = { ...options, columnMap };
  const csv = tableToCsv(t, { ...(columnMap ? { columnMap } : {}), ...(outflow ? { outflow } : {}) });
  const result = parseCsv(csv, outflow ? { ...options, amountSign: 'keep' } : options);
  if (result.kind === 'NeedsSignChoice' && columnMap) {
    // Unsigned amounts: ask which description groups are money paid, not one yes/no for every row.
    question.value = { kind: 'NeedsDirectionChoice', groups: directionGroups(t, columnMap.description) };
    phase.value = 'questions';
    return;
  }
  if (result.kind === 'ParseSuccess') {
    skippedRows.value = result.errors;
    startHunt(detectAll(result.transactions));
    table = null; // no longer needed
    outflow = null;
    question.value = null;
    phase.value = 'parsing';
    return;
  }
  question.value = result;
  phase.value = 'questions';
}

function run(): void {
  if (table) {
    runTable(table);
    return;
  }
  const result = parseCsv(statementText, options);

  if (result.kind === 'ParseSuccess') {
    skippedRows.value = result.errors;
    startHunt(detectAll(result.transactions));
    statementText = ''; // no longer needed
    question.value = null;
    phase.value = 'parsing';
    return;
  }

  question.value = result;
  phase.value = 'questions';
}

/** Start a session with statement text. Runs the parser straight away. */
export function beginSession(text: string): void {
  table = null;
  outflow = null;
  pickSheet = null;
  statementText = text;
  options = {};
  skippedRows.value = [];
  run();
}

/** Merge an answer into the parse options and parse again. */
export function answerQuestion(answer: ParseOptions): void {
  if (phase.value !== 'questions') return;
  options = { ...options, ...answer };
  run();
}

/** The walk is over (or skipped): show the graveyard. */
export function finishParsing(): void {
  if (phase.value === 'parsing') phase.value = 'hunt';
}

export function openReport(): void {
  if (phase.value === 'hunt') phase.value = 'report';
}

export function backToHunt(): void {
  if (phase.value === 'report') phase.value = 'hunt';
}

/** Forget the statement and return to the landing screen. */
export function resetSession(): void {
  statementText = '';
  table = null;
  outflow = null;
  pickSheet = null;
  options = {};
  question.value = null;
  skippedRows.value = [];
  resetHunt();
  phase.value = 'landing';
}

/** Start a session with a PDF or Excel table. The header block is already gone. */
export function beginImport(imported: ImportedTable): void {
  statementText = '';
  table = imported;
  outflow = null;
  pickSheet = null;
  options = {};
  skippedRows.value = [];
  run();
}

/**
 * Start from a reader's outcome: a table, or a sheet question. A failure is the
 * caller's to show (the landing screen keeps its message).
 */
export function beginImportOutcome(outcome: ImportOutcome): void {
  if (!outcome.ok) return;
  if ('table' in outcome) {
    beginImport(outcome.table);
    return;
  }
  statementText = '';
  table = null;
  options = {};
  pickSheet = outcome.pick;
  question.value = outcome.choice;
  phase.value = 'questions';
}

/** The user marked these leading-word groups as money they paid. */
export function answerDirection(paidGroups: readonly string[]): void {
  if (phase.value !== 'questions' || !table) return;
  outflow = new Set(paidGroups);
  run();
}

/** The user chose a sheet. */
export function answerSheet(name: string): void {
  if (phase.value !== 'questions' || !pickSheet) return;
  const outcome = pickSheet(name);
  pickSheet = null;
  if (outcome.ok) beginImportOutcome(outcome);
  else resetSession();
}