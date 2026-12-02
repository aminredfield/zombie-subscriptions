/**
 * types.ts — All shared types for the monster detection layer.
 * No logic; pure type declarations.
 */

export type { Transaction } from '../parser/types.js';

export type MonsterType = 'Vampire' | 'Doppelganger' | 'Ghost';

export interface VampireInfo {
  /** First amount (absolute minor units, original currency). */
  from: number;
  /** Latest (final) amount reached (absolute minor units, original currency). */
  to: number;
  /** Original currency code. */
  currency: string;
  /** Percent increase from `from` to `to`, rounded to 1 decimal. */
  percent: number;
  /** ISO date of the first charge at the `from` price. */
  startDate: string;
  /** ISO date of the last charge (the `to` price). */
  endDate: string;
}

export interface Monster {
  type: MonsterType;
  /** Populated when type === 'Vampire'. */
  vampire?: VampireInfo;
  /** Populated when type === 'Ghost'. "Unknown recurring charge — check it." */
  ghostNote?: string;
  /**
   * Populated when type === 'Doppelganger'. IDs of the linked groups that are
   * active in the same period. Empty when the only reason is a double charge.
   */
  doppelgangerIds?: string[];
  /**
   * Populated when type === 'Doppelganger' and the merchant billed the same
   * amount twice on the same day. ISO dates, ascending.
   */
  doubleChargeDates?: string[];
}

export interface RecurringCharge {
  /** Stable deterministic id: hash of merchant|currency|interval|seriesIndex. */
  id: string;
  /** Normalised merchant name. */
  merchant: string;
  interval: 'weekly' | 'monthly' | 'yearly';
  /** All transactions in this group, sorted ascending by date. */
  transactions: import('../parser/types.js').Transaction[];
  /** Most recent transaction's amount (negative minor units). */
  latestAmount: number;
  currency: string;
  /** |latestAmount| × annualFactor. Positive. */
  annualCost: number;
  monsters: Monster[];
  /** Set when card amounts vary but no originalCurrency is present in the file. */
  amountNote?: string;
  /** Refund transactions echoing this merchant's charges. */
  relatedRefunds: import('../parser/types.js').Transaction[];
  /** IDs of Doppelganger-linked groups (shortcut, same as Monster.doppelgangerIds). */
  doppelgangerIds?: string[];
}

export interface Trap {
  id: string;
  service: string;
  /** ISO date string. */
  trialEndDate: string;
  /** Minor units charged each period after the trial. */
  price: number;
  currency: string;
  /** How often it charges after the trial. */
  interval: 'monthly' | 'yearly';
}

export interface TrapSuggestion {
  service?: string;
  /** ISO date string if parseable. */
  trialEndDate?: string;
  /** Minor units if parseable. */
  price?: number;
  currency?: string;
  /** Always present: tells the user to verify these values. */
  disclaimer: string;
}
