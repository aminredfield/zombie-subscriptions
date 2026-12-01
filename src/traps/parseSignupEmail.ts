/**
 * parseSignupEmail.ts
 * Suggestions from a pasted signup email. Everything here is a guess for the
 * user to confirm; nothing is saved from it.
 */

import { extractTrialFromEmail } from '../detection/trap.js';
import type { TrapInterval } from '../detection/trap.js';
import type { TrapSuggestion } from '../detection/types.js';

export interface SignupGuess extends TrapSuggestion {
  interval?: TrapInterval;
}

/** "per year", "/yr", "annually", "yearly" → yearly. "per month", "/mo", "monthly" → monthly. */
export function guessInterval(text: string): TrapInterval | undefined {
  const yearly = /(?:per|a|each|\/)\s*(?:year|yr)\b|\bannual(?:ly)?\b|\byearly\b/i.test(text);
  const monthly = /(?:per|a|each|\/)\s*(?:month|mo)\b|\bmonthly\b/i.test(text);
  if (yearly && !monthly) return 'yearly';
  if (monthly && !yearly) return 'monthly';
  return undefined;
}

export function parseSignupEmail(text: string): SignupGuess {
  const guess: SignupGuess = extractTrialFromEmail(text);
  const interval = guessInterval(text);
  if (interval) guess.interval = interval;
  return guess;
}
