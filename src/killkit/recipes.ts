/**
 * recipes.ts
 * Static cancel recipes, keyed by normalised merchant. Every brand here is
 * fictional and every URL sits on the reserved .example domain, so nothing can
 * point at a real company. Unknown merchants get the generic recipe.
 */

import type { FrictionTrap, Recipe } from './types.js';

const retention = (text: string): FrictionTrap => ({
  kind: 'retention-discount',
  text,
});
const phoneOnly = (text: string): FrictionTrap => ({
  kind: 'phone-only',
  text,
});
const beforeRenewal = (text: string): FrictionTrap => ({
  kind: 'cancel-before-renewal',
  text,
});

function recipe(
  merchant: string,
  host: string,
  path: string,
  steps: readonly string[],
  friction: readonly FrictionTrap[],
): Recipe {
  return {
    merchant,
    cancelUrl: `https://${host}.example${path}`,
    steps,
    friction,
    generic: false,
  };
}

const ALL: readonly Recipe[] = [
  recipe(
    'Grimbyte Cloud',
    'grimbyte-cloud',
    '/account',
    [
      'Sign in to your Grimbyte Cloud account.',
      'Open Account, then Plan and storage.',
      'Choose "Cancel plan" at the bottom of the page.',
      'Answer the short survey, or skip it.',
      'Keep the confirmation email.',
    ],
    [
      retention('It offers three months at half price when you press Cancel. You can decline and carry on.'),
      beforeRenewal('Cancel at least a day before the monthly renewal date, or the next month is charged.'),
    ],
  ),
  recipe(
    'Haunt & Stream',
    'haunt-stream',
    '/settings/membership',
    [
      'Sign in to Haunt & Stream on the website (the app has no cancel button).',
      'Open Settings, then Membership.',
      'Choose "Finish membership".',
      'Confirm on the last page. Your membership runs to the end of the period you paid for.',
    ],
    [retention('A "pause instead" offer appears first. Look for the smaller "Continue to cancel" link.')],
  ),
  recipe(
    'Crypt Fitness',
    'crypt-fitness',
    '/membership',
    [
      'Cancelling needs a phone call or a visit to your gym. The website only shows the number.',
      'Call the number on the membership page, or visit the front desk, and ask for a written cancellation.',
      'Ask for the date the last payment will be taken, and write it down.',
      'Ask for the confirmation by email.',
    ],
    [
      phoneOnly('There is no online cancel. Calls can be long: have your member number ready.'),
      beforeRenewal('Most memberships need one full billing cycle of notice. Ask for the exact date.'),
    ],
  ),
  recipe(
    'Wraith Reads',
    'wraith-reads',
    '/account/subscription',
    [
      'Sign in to Wraith Reads.',
      'Open Account, then Subscription.',
      'Choose "Cancel subscription".',
      'Confirm, and keep the email it sends.',
    ],
    [beforeRenewal('Your plan renews on the same date each month. Cancel before that date or you pay again.')],
  ),
  recipe(
    'Specter Abroad',
    'specter-abroad',
    '/billing',
    [
      'Sign in to Specter Abroad.',
      'Open Billing, then Manage plan.',
      'Choose "End plan".',
      'Check your next statement: the charge should stop after your last billing date.',
    ],
    [retention('A discount code is offered on the last page. You can close it without accepting.')],
  ),
  recipe(
    'Dungeon Quarterly',
    'dungeon-quarterly',
    '/subscriptions',
    [
      'Sign in to Dungeon Quarterly.',
      'Open Subscriptions and pick your box plan.',
      'Choose "Stop future boxes".',
      'Confirm. Boxes already paid for will still arrive.',
    ],
    [beforeRenewal('Cancel at least 10 days before the next box ships, or it is charged and sent.')],
  ),
  recipe(
    'Nocturnal News',
    'nocturnal-news',
    '/manage',
    ['Sign in to Nocturnal News.', 'Open Manage subscription.', 'Choose "Cancel".', 'Confirm, and keep the email.'],
    [phoneOnly('Print subscriptions can only be cancelled by phone. Digital ones can be cancelled online.')],
  ),
  recipe(
    'Specter Music',
    'specter-music',
    '/profile/plan',
    ['Sign in to Specter Music.', 'Open Profile, then Plan.', 'Choose "Switch to free" and confirm.'],
    [retention('It may offer a family plan instead. You can decline.')],
  ),
  recipe(
    'Dungeon Delivery',
    'dungeon-delivery',
    '/orders/membership',
    [
      'Sign in to Dungeon Delivery.',
      'Open Orders, then Membership.',
      'Choose "End membership".',
      'Confirm on the next page.',
    ],
    [beforeRenewal('The membership renews yearly. Cancel before the renewal date to avoid a full year.')],
  ),
  recipe(
    'Vexa Play',
    'vexa-play',
    '/account/cancel',
    ['Sign in to Vexa Play.', 'Open Account, then Cancel.', 'Choose "Cancel my plan" and confirm.'],
    [beforeRenewal('The plan renews monthly. Cancel before the renewal date.')],
  ),
];

/** The lookup table: lower-cased normalised merchant → recipe. */
export const RECIPES: ReadonlyMap<string, Recipe> = new Map(ALL.map((r) => [r.merchant.toLowerCase(), r]));

export interface GenericRecipeOptions {
  /** A free trial: nothing has been charged yet, so there is no statement entry to quote. */
  trial?: boolean;
}

/**
 * The route that works for almost any service. Used when no recipe exists.
 * Mentions app stores in general terms only, never a store by name.
 *
 * `serviceName` null means we do not know who it is (a Ghost): the steps then
 * name nobody. A name is never turned into a possessive ("X's"); it reads
 * "the X website".
 */
export function genericRecipe(serviceName: string | null, options: GenericRecipeOptions = {}): Recipe {
  const name = serviceName?.trim() ?? '';
  const signIn =
    serviceName === null
      ? 'Once you know who it is, sign in to their website and open your account settings.'
      : name === ''
        ? "Sign in to the service's website and open your account settings."
        : `Sign in to the ${name} website and open your account settings.`;
  const steps = [
    signIn,
    'Look for Subscription, Membership, Plan or Billing, and choose Cancel.',
    "If you subscribed through your phone's app store, cancel it in the subscriptions settings of that store instead.",
  ];
  if (!options.trial) {
    steps.push(
      'If neither works, ask your bank to stop the payment. Give them the merchant name exactly as it appears on your statement.',
    );
  }
  steps.push('Keep the confirmation email or a screenshot.');
  return {
    merchant: name,
    cancelUrl: null,
    generic: true,
    steps,
    friction: [beforeRenewal('Cancel before the next renewal date, or one more charge may go through.')],
  };
}

/** The recipe for a normalised merchant, or the generic one. */
export function findRecipe(merchant: string, options: GenericRecipeOptions = {}): Recipe {
  return RECIPES.get(merchant.trim().toLowerCase()) ?? genericRecipe(merchant, options);
}
