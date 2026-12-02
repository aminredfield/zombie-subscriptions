import { describe, it, expect } from 'vitest';
import { buildCancellationLetter, cardLine, validateLast4, NAME_PLACEHOLDER } from './letterTemplate.js';
import { buildDisputeLetter } from './disputeTemplate.js';

const TODAY = new Date(2026, 2, 15); // March 15, 2026, local time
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
