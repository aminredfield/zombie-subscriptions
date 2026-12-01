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

export type Phase = 'landing' | 'parsing' | 'questions' | 'hunt' | 'report';

export type Question = NeedsColumnMapping | NeedsDateFormatChoice | NeedsSignChoice;

export const phase = signal<Phase>('landing');

/** The parser question waiting for an answer, if any. */
export const question = signal<Question | null>(null);

/** Rows the parser could not read: line number and reason, never the row text. */
export const skippedRows = signal<readonly ParseError[]>([]);

let statementText = '';
let options: ParseOptions = {};

function run(): void {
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
  options = {};
  question.value = null;
  skippedRows.value = [];
  resetHunt();
  phase.value = 'landing';
}
