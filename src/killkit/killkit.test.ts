import { describe, it, expect } from 'vitest';
import { RECIPES, findRecipe, genericRecipe } from './recipes.js';
import { buildKitPlan } from './kitPlan.js';
import { buildCancellationLetter, cardLine, validateLast4, NAME_PLACEHOLDER } from './letterTemplate.js';
import { buildDisputeLetter } from './disputeTemplate.js';
import { parseCsv } from '../parser/parseCsv.js';
import { detectAll } from '../detection/detectAll.js';
import demoCsv from '../fixtures/demo-statement.SYNTHETIC.csv?raw';
import { doppelganger, ghost, mkCharge, vampire } from '../test/factories.js';

const TODAY = new Date(2026, 2, 15); // March 15, 2026, local time

/** Every fictional brand the project ships. Nothing outside this list may have a recipe. */
const FICTIONAL = new Set([
  'grimbyte cloud',
  'haunt & stream',
  'crypt fitness',
  'wraith reads',
  'specter abroad',
  'dungeon quarterly',
  'nocturnal news',
  'specter music',
  'dungeon delivery',
  'vexa play',
]);

describe('recipes', () => {
  it('finds a recipe by normalised merchant, ignoring case and spaces', () => {
    expect(findRecipe('Grimbyte Cloud').generic).toBe(false);
    expect(findRecipe('  grimbyte cloud ').merchant).toBe('Grimbyte Cloud');
    expect(findRecipe('HAUNT & STREAM').cancelUrl).toContain('haunt-stream');
  });

  it('every recipe has a URL on the reserved .example domain over https', () => {
    for (const r of RECIPES.values()) {
      expect(r.cancelUrl, r.merchant).toMatch(/^https:\/\/[a-z0-9-]+\.example\/[a-z0-9/-]*$/);
      expect(new URL(r.cancelUrl ?? '').hostname.endsWith('.example')).toBe(true);
    }
  });

  it('every recipe has numbered steps and at least one friction trap of a known kind', () => {
    for (const r of RECIPES.values()) {
      expect(r.steps.length, r.merchant).toBeGreaterThanOrEqual(3);
      expect(r.friction.length, r.merchant).toBeGreaterThanOrEqual(1);
      for (const f of r.friction) {
        expect(['retention-discount', 'phone-only', 'cancel-before-renewal']).toContain(f.kind);
        expect(f.text.length).toBeGreaterThan(10);
      }
    }
  });

  it('uses all three friction kinds somewhere', () => {
    const kinds = new Set([...RECIPES.values()].flatMap((r) => r.friction.map((f) => f.kind)));
    expect(kinds).toEqual(new Set(['retention-discount', 'phone-only', 'cancel-before-renewal']));
  });

  it('has recipes only for fictional brands', () => {
    for (const key of RECIPES.keys()) expect(FICTIONAL.has(key), key).toBe(true);
  });

  it('every merchant in the demo statement has a recipe (except the Ghost)', () => {
    const parsed = parseCsv(demoCsv);
    if (parsed.kind !== 'ParseSuccess') throw new Error('demo did not parse');
    const merchants = new Set(parsed.transactions.map((t) => t.normalisedDescriptor.replace(/^Pending: /i, '')));
    const missing = [...merchants].filter((m) => !/^Pmt$/i.test(m) && findRecipe(m).generic);
    expect(missing).toEqual([]);
  });

  it('every grave the demo produces gets a real recipe, except the Ghost', () => {
    const parsed = parseCsv(demoCsv);
    if (parsed.kind !== 'ParseSuccess') throw new Error('demo did not parse');
    for (const c of detectAll(parsed.transactions)) {
      const isGhost = c.monsters.some((m) => m.type === 'Ghost');
      expect(findRecipe(c.merchant).generic, c.merchant).toBe(isGhost);
    }
  });

  describe('generic fallback', () => {
    const generic = findRecipe('Some Unlisted Service');

    it('is marked generic and has no URL', () => {
      expect(generic.generic).toBe(true);
      expect(generic.cancelUrl).toBeNull();
    });

    it('covers account settings, the phone app-store subscriptions, and asking the bank', () => {
      const text = generic.steps.join('\n').toLowerCase();
      expect(text).toContain('account settings');
      expect(text).toContain("phone's app store");
      expect(text).toContain('subscriptions settings');
      expect(text).toContain('ask your bank to stop the payment');
    });

    it('names the service in the first step, without a possessive', () => {
      expect(generic.steps[0]).toBe('Sign in to the Some Unlisted Service website and open your account settings.');
    });

    it('never builds "X\'s" from a service name, even a name ending in s', () => {
      for (const name of ['Phantom Notes', 'Some Unlisted Service', 'Bones']) {
        const text = genericRecipe(name).steps.join('\n');
        expect(text, name).toContain(`the ${name} website`);
        expect(text, name).not.toContain(`${name}'s`);
        expect(text, name).not.toContain(`${name}'`);
      }
    });

    it('copes with an empty name', () => {
      expect(genericRecipe('').steps[0]).toContain('the service');
    });

    it('with no name (a Ghost) names nobody', () => {
      const steps = genericRecipe(null).steps;
      expect(steps[0]).toBe('Once you know who it is, sign in to their website and open your account settings.');
      expect(genericRecipe(null).merchant).toBe('');
    });

    it('for a trial, drops the step about the name on your statement', () => {
      const trial = genericRecipe('Phantom Notes', { trial: true }).steps.join('\n');
      expect(trial).not.toMatch(/statement/i);
      expect(trial).not.toContain('stop the payment');
      expect(trial).toContain('the Phantom Notes website');
      expect(findRecipe('Phantom Notes', { trial: true }).steps).toEqual(
        genericRecipe('Phantom Notes', { trial: true }).steps,
      );
    });
  });
});

describe('kit plan', () => {
  const grimbyte15 = mkCharge({
    id: 'a',
    merchant: 'Grimbyte Cloud',
    dates: ['2026-01-15', '2026-02-15', '2026-03-15'],
    monsters: [doppelganger(['b'])],
  });
  const grimbyte28 = mkCharge({
    id: 'b',
    merchant: 'Grimbyte Cloud',
    dates: ['2026-01-28', '2026-02-28', '2026-03-28'],
    monsters: [doppelganger(['a'])],
  });

  it('a plain charge has only the recipe', () => {
    const plan = buildKitPlan({
      charge: mkCharge({ id: 'x', merchant: 'Wraith Reads' }),
      siblings: [],
      types: ['Zombie'],
    });
    expect(plan.recipe.merchant).toBe('Wraith Reads');
    expect(plan.findOut).toBeNull();
    expect(plan.killNote).toBeNull();
    expect(plan.priceRiseNote).toBeNull();
  });

  describe('Ghost: find out who is charging you, before any cancel step', () => {
    const charge = mkCharge({
      id: 'g',
      merchant: 'Pmt',
      amount: 499,
      rawDescriptor: 'PMT 009182',
      dates: ['2026-01-01', '2026-02-01', '2026-03-01'],
      monsters: [ghost()],
    });
    const plan = buildKitPlan({
      charge,
      siblings: [],
      types: ['Ghost', 'Zombie'],
    });

    it('has find-out steps with the amount, the latest date and the raw descriptor', () => {
      expect(plan.findOut?.heading).toBe('First, find out who is charging you');
      const text = plan.findOut?.steps.join('\n') ?? '';
      expect(text).toContain('email and your app receipts');
      expect(text).toContain('$4.99');
      expect(text).toContain('Mar 1, 2026');
      expect(text).toContain('Ask your bank who the merchant is');
      expect(text).toContain('PMT 009182');
    });

    it('uses the generic cancel recipe, because the merchant is unknown', () => {
      expect(plan.recipe.generic).toBe(true);
    });

    it('never shows the normalised Ghost merchant: the generic steps name nobody', () => {
      expect(plan.recipe.steps[0]).toBe(
        'Once you know who it is, sign in to their website and open your account settings.',
      );
      expect(plan.recipe.merchant).toBe('');
      expect(JSON.stringify(plan)).not.toMatch(/\bPmt\b/);
    });

    it('uses the name the user typed for a Ghost, and its recipe when there is one', () => {
      const typed = buildKitPlan({ charge, siblings: [], types: ['Ghost', 'Zombie'], recipeName: 'Phantom Notes' });
      expect(typed.recipe.steps[0]).toBe('Sign in to the Phantom Notes website and open your account settings.');
      const known = buildKitPlan({ charge, siblings: [], types: ['Ghost', 'Zombie'], recipeName: 'Wraith Reads' });
      expect(known.recipe.generic).toBe(false);
      expect(known.recipe.merchant).toBe('Wraith Reads');
    });

    it('never says fraud', () => {
      expect(JSON.stringify(plan)).not.toMatch(/fraud/i);
    });
  });

  describe('Doppelganger: which series dies and that the twin stays', () => {
    it('names the killed series by billing day and the twin that stays', () => {
      const plan = buildKitPlan({
        charge: grimbyte28,
        siblings: [grimbyte15],
        types: ['Doppelganger', 'Zombie'],
      });
      expect(plan.killNote).toContain('This kills the series billed on the 28th');
      expect(plan.killNote).toContain('twin, billed on the 15th');
      expect(plan.killNote).toContain('stays');
    });

    it('swaps the roles for the other series', () => {
      const plan = buildKitPlan({
        charge: grimbyte15,
        siblings: [grimbyte28],
        types: ['Doppelganger', 'Zombie'],
      });
      expect(plan.killNote).toContain('kills the series billed on the 15th');
      expect(plan.killNote).toContain('twin, billed on the 28th');
    });

    it('a double charge names the date and suggests a refund request', () => {
      const charge = mkCharge({
        id: 'd',
        monsters: [doppelganger([], ['2026-02-15'])],
      });
      const plan = buildKitPlan({
        charge,
        siblings: [],
        types: ['Doppelganger', 'Zombie'],
      });
      expect(plan.killNote).toContain('charged twice for the same amount on Feb 15, 2026');
      expect(plan.killNote).toContain('refund the extra charge');
    });
  });

  describe('Vampire: the price rise goes in the letter', () => {
    const charge = mkCharge({
      id: 'v',
      merchant: 'Haunt & Stream',
      monsters: [vampire()],
    });
    it('points at the rise', () => {
      const plan = buildKitPlan({
        charge,
        siblings: [],
        types: ['Vampire', 'Zombie'],
      });
      expect(plan.priceRiseNote).toContain('$7.99 to $9.99 (+25.0%)');
      expect(plan.priceRiseNote).toContain('written into the letter');
    });
  });

  describe('Trap', () => {
    it('adds a cancel-before friction trap with the trial end date and a note', () => {
      const plan = buildKitPlan({
        charge: mkCharge({ id: 't', merchant: 'Vexa Play', dates: [] }),
        siblings: [],
        types: ['Trap', 'Zombie'],
        trial: { trialEndDate: '2026-03-20', priceText: '$9.99 / month' },
      });
      expect(plan.recipe.friction[0]?.kind).toBe('cancel-before-renewal');
      expect(plan.recipe.friction[0]?.text).toContain('Cancel before Mar 20, 2026');
      expect(plan.killNote).toContain('2 days before');
    });

    it('an unknown trial service gets generic steps without the statement step', () => {
      const plan = buildKitPlan({
        charge: mkCharge({ id: 't', merchant: 'Phantom Notes', dates: [] }),
        siblings: [],
        types: ['Trap', 'Zombie'],
        recipeName: 'Phantom Notes',
        trial: { trialEndDate: '2026-03-20', priceText: '$9.99 / month' },
      });
      expect(plan.recipe.generic).toBe(true);
      const text = plan.recipe.steps.join('\n');
      expect(text).toContain('Sign in to the Phantom Notes website');
      expect(text).not.toMatch(/as it appears on your statement/);
    });

    it('a charge that is not a trial keeps the statement step', () => {
      const plan = buildKitPlan({
        charge: mkCharge({ id: 'u', merchant: 'Phantom Notes' }),
        siblings: [],
        types: ['Zombie'],
      });
      expect(plan.recipe.steps.join('\n')).toContain('as it appears on your statement');
    });
  });
});

describe('last 4 digits', () => {
  it('accepts empty (optional) and exactly four digits', () => {
    expect(validateLast4('')).toEqual({ ok: true, value: '' });
    expect(validateLast4('   ')).toEqual({ ok: true, value: '' });
    expect(validateLast4('1234')).toEqual({ ok: true, value: '1234' });
    expect(validateLast4(' 0042 ')).toEqual({ ok: true, value: '0042' });
  });

  it.each(['123', '12345', 'abcd', '12a4', '12 34', '1234-', '１２３４'])('rejects %s', (value) => {
    const result = validateLast4(value);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toMatch(/4 digits/);
  });

  it('the card line appears only for four digits', () => {
    expect(cardLine('1234')).toBe('The charges appear on my card ending in 1234.');
    expect(cardLine('12')).toBeNull();
    expect(cardLine('')).toBeNull();
    expect(cardLine(undefined)).toBeNull();
  });
});

describe('cancellation letter', () => {
  const base = { serviceName: 'Grimbyte Cloud', today: TODAY };

  it("is plain text with the service name and today's date", () => {
    const letter = buildCancellationLetter(base);
    expect(letter.split('\n')[0]).toBe('March 15, 2026');
    expect(letter).toContain('To: Grimbyte Cloud customer support');
    expect(letter).toContain('Please cancel my subscription to Grimbyte Cloud');
    expect(letter).not.toMatch(/<[a-z]/i);
  });

  it('leaves a visible placeholder when no name is typed', () => {
    expect(buildCancellationLetter(base).endsWith(NAME_PLACEHOLDER)).toBe(true);
  });

  it('signs with the typed name', () => {
    const letter = buildCancellationLetter({ ...base, userName: '  Pat Doe ' });
    expect(letter.endsWith('Thank you,\nPat Doe')).toBe(true);
    expect(letter).not.toContain(NAME_PLACEHOLDER);
  });

  it('mentions the card only when 4 digits are given', () => {
    expect(buildCancellationLetter({ ...base, last4: '1234' })).toContain('card ending in 1234');
    expect(buildCancellationLetter(base)).not.toContain('card ending');
    expect(buildCancellationLetter({ ...base, last4: '12' })).not.toContain('card ending');
  });

  it('a Vampire letter states the price rise from the statement figures', () => {
    const letter = buildCancellationLetter({
      ...base,
      serviceName: 'Haunt & Stream',
      priceRise: {
        from: 799,
        to: 999,
        currency: 'USD',
        percent: 25,
        startDate: '2026-01-03',
        endDate: '2026-10-03',
      },
    });
    expect(letter).toContain('the price went up from $7.99 to $9.99 (+25.0%) between Jan 3, 2026 and Oct 3, 2026');
  });

  it('no price-rise paragraph without a rise', () => {
    expect(buildCancellationLetter(base)).not.toContain('price went up');
  });

  it('asks for written confirmation and cites no law', () => {
    const letter = buildCancellationLetter(base);
    expect(letter).toContain('confirm the cancellation in writing');
    expect(letter).not.toMatch(/\b(law|statute|regulation|act of|section \d+|legally|§)\b/i);
  });

  it('keeps a placeholder for a missing service name', () => {
    expect(buildCancellationLetter({ ...base, serviceName: '  ' })).toContain('[Service name]');
  });
});

describe('dispute letter', () => {
  const base = { serviceName: 'Grimbyte Cloud', today: TODAY };
  const letter = buildDisputeLetter({
    ...base,
    userName: 'Pat Doe',
    last4: '1234',
  });

  it('is about charges after cancelling and leaves the details for the user to fill', () => {
    expect(letter.split('\n')[0]).toBe('March 15, 2026');
    expect(letter).toContain('Subject: Charges taken after I cancelled');
    expect(letter).toContain('I cancelled my subscription to Grimbyte Cloud on [date you cancelled]');
    expect(letter).toContain('[date and amount of each charge taken after you cancelled]');
  });

  it('includes the card and the name', () => {
    expect(letter).toContain('card ending in 1234');
    expect(letter.endsWith('Pat Doe')).toBe(true);
  });

  it('asks for a review and promises nothing', () => {
    expect(letter).toContain('Please review these charges');
    expect(letter).not.toMatch(/\b(will be refunded|we will|you will|guarantee|must refund|entitled)\b/i);
  });

  it('cites no law', () => {
    expect(letter).not.toMatch(/\b(law|statute|regulation|act of|section \d+|legally|chargeback|§)\b/i);
  });

  it('uses a placeholder when no name is typed and no card line without digits', () => {
    const bare = buildDisputeLetter(base);
    expect(bare.endsWith(NAME_PLACEHOLDER)).toBe(true);
    expect(bare).not.toContain('card ending');
  });
});
