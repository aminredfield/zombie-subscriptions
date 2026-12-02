/**
 * kitPlan.ts
 * What the kill kit says for each monster type. Pure text from the charge's
 * own data; takes no monster state.
 */

import type { RecurringCharge } from '../detection/types.js';
import { formatMoney, formatPerPeriod } from '../utils/currency.js';
import { billingDay, formatDateSpan, formatDisplayDate } from '../utils/date.js';
import { findRecipe, genericRecipe } from './recipes.js';
import type { FrictionTrap, KitPlan, PriceRise } from './types.js';

export interface TrialInfo {
  trialEndDate: string;
  /** "$9.99 / month" */
  priceText: string;
}

export interface KitPlanInput {
  charge: RecurringCharge;
  /** The charges this one is a Doppelganger of (the twins). */
  siblings: readonly RecurringCharge[];
  /** Data-derived types, plus "Zombie" and "Trap" where they apply. */
  types: readonly string[];
  /**
   * What to look up the recipe by. Defaults to the charge's normalised merchant,
   * except for a Ghost: its normalised merchant ("Pmt") is never shown, so a
   * Ghost without a name the user typed gets generic steps that name nobody.
   */
  recipeName?: string;
  trial?: TrialInfo;
}

function latestDate(charge: RecurringCharge): string {
  return charge.transactions[charge.transactions.length - 1]?.date ?? '';
}

function series(charge: RecurringCharge): string {
  return billingDay(charge.interval, latestDate(charge));
}

function span(charge: RecurringCharge): string {
  const first = charge.transactions[0];
  const last = charge.transactions[charge.transactions.length - 1];
  return first && last ? formatDateSpan(first.date, last.date) : '';
}

function ghostSteps(charge: RecurringCharge): KitPlan['findOut'] {
  const last = charge.transactions[charge.transactions.length - 1];
  const amount = formatMoney(Math.abs(charge.latestAmount), charge.currency);
  const when = last ? ` on ${formatDisplayDate(last.date)}` : '';
  const raw = [...new Set(charge.transactions.map((t) => t.rawDescriptor))][0];
  return {
    heading: 'First, find out who is charging you',
    steps: [
      `Search your email and your app receipts for ${amount}${when}.`,
      raw
        ? `Ask your bank who the merchant is. Give them the text from your statement: "${raw}".`
        : 'Ask your bank who the merchant is.',
      'Once you know who it is, cancel it with them using the steps below.',
    ],
  };
}

function doppelgangerNote(charge: RecurringCharge, siblings: readonly RecurringCharge[]): string | null {
  const dates = charge.monsters.find((m) => m.type === 'Doppelganger')?.doubleChargeDates ?? [];
  const parts: string[] = [];

  if (siblings.length > 0) {
    const twins = siblings
      .map((s) => `${series(s)} (${formatPerPeriod(s.latestAmount, s.currency, s.interval)}, ${span(s)})`)
      .join(' and ');
    parts.push(
      `This kills the series ${series(charge)} (${formatPerPeriod(charge.latestAmount, charge.currency, charge.interval)}, ${span(charge)}). Its twin, ${twins}, stays. Cancel the twin separately if you want it gone too.`,
    );
  }
  if (dates.length > 0) {
    parts.push(
      `It was charged twice for the same amount on ${dates.map(formatDisplayDate).join(', ')}. Ask the service to refund the extra charge when you cancel.`,
    );
  }
  return parts.length > 0 ? parts.join(' ') : null;
}

function priceRise(charge: RecurringCharge): PriceRise | null {
  const info = charge.monsters.find((m) => m.type === 'Vampire')?.vampire;
  return info ?? null;
}

export function buildKitPlan(input: KitPlanInput): KitPlan {
  const { charge, siblings, types, trial } = input;
  const options = { trial: trial !== undefined };
  const typed = input.recipeName?.trim();
  const base = types.includes('Ghost')
    ? typed
      ? findRecipe(typed, options)
      : genericRecipe(null, options)
    : findRecipe(typed || charge.merchant, options);

  let recipe = base;
  if (trial) {
    const extra: FrictionTrap = {
      kind: 'cancel-before-renewal',
      text: `Cancel before ${formatDisplayDate(trial.trialEndDate)}. After that the first payment of ${trial.priceText} is taken.`,
    };
    recipe = { ...base, friction: [extra, ...base.friction] };
  }

  const rise = types.includes('Vampire') ? priceRise(charge) : null;

  return {
    recipe,
    findOut: types.includes('Ghost') ? ghostSteps(charge) : null,
    killNote: trial
      ? `The trial ends on ${formatDisplayDate(trial.trialEndDate)} and then costs ${trial.priceText}. The reminder below nudges you 2 days before.`
      : types.includes('Doppelganger')
        ? doppelgangerNote(charge, siblings)
        : null,
    priceRiseNote: rise
      ? `The price rose from ${formatMoney(rise.from, rise.currency)} to ${formatMoney(rise.to, rise.currency)} (+${rise.percent.toFixed(1)}%). It is already written into the letter below.`
      : null,
  };
}
