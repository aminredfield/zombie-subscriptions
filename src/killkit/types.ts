/** Types for the kill kit: static recipes and the text builders. No monster state in here. */

export type FrictionKind = 'retention-discount' | 'phone-only' | 'cancel-before-renewal';

/** Something the service is known to do that makes cancelling harder. */
export interface FrictionTrap {
  kind: FrictionKind;
  text: string;
}

export interface Recipe {
  /** The normalised merchant this recipe is for. */
  merchant: string;
  /** Where to cancel. Fictional brands use the reserved .example domain. Null for the generic recipe. */
  cancelUrl: string | null;
  steps: readonly string[];
  friction: readonly FrictionTrap[];
  /** True for the fallback used when we have no recipe for the merchant. */
  generic: boolean;
}

/** A price rise the letter can mention. Figures come from the statement. */
export interface PriceRise {
  /** Minor units in `currency`. */
  from: number;
  to: number;
  currency: string;
  percent: number;
  startDate: string;
  endDate: string;
}

export interface LetterInput {
  serviceName: string;
  today: Date;
  /** Optional. Typed by the user, never stored. */
  userName?: string;
  /** Optional, exactly four digits. Typed by the user, never stored. */
  last4?: string;
  priceRise?: PriceRise;
}

export interface KitSection {
  heading: string;
  steps: readonly string[];
}

export interface KitPlan {
  recipe: Recipe;
  /** Ghost only: steps that come before any cancel step. */
  findOut: KitSection | null;
  /** Which series dies and which twin stays, a double charge, or the trial dates. */
  killNote: string | null;
  /** Vampire only: points at the price rise written into the letter. */
  priceRiseNote: string | null;
}
