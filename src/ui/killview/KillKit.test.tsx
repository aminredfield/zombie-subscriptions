import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { KillKit } from './KillKit.js';
import { COPY_UNAVAILABLE_MESSAGE } from './clipboard.js';
import { getMonster, resetHunt, startHunt, zombify } from '../../monsters/monsterStore.js';
import { createTrap } from '../../detection/trap.js';
import { addTrap } from '../../traps/trapStore.js';
import { doppelganger, ghost, mkCharge, vampire } from '../../test/factories.js';
import type { RecurringCharge } from '../../detection/types.js';
import type { Monster } from '../../monsters/Monster.js';

function kitFor(charge: RecurringCharge, others: RecurringCharge[] = []): Monster {
  startHunt([charge, ...others]);
  zombify(charge.id);
  const monster = getMonster(charge.id);
  if (!monster) throw new Error('no monster');
  render(<KillKit monster={monster} />);
  return monster;
}

const letter = (name: string): string =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name }).value;

beforeEach(() => resetHunt());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('KillKit recipe', () => {
  it('shows the fictional recipe with a .example link that opens in a new tab safely', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Grimbyte Cloud' }));
    const link = screen.getByRole('link', { name: /Open the cancel page for Grimbyte Cloud/ });
    expect(link.getAttribute('href')).toMatch(/^https:\/\/[a-z-]+\.example\//);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getByRole('heading', { name: 'How to cancel' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Watch out for' })).toBeTruthy();
  });

  it('falls back to the generic recipe for an unknown merchant, with no link', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Lantern Unknown Co' }));
    expect(screen.getByRole('heading', { name: 'How to cancel (general steps)' })).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('puts the Ghost "find out who is charging you" steps before any cancel step', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] }));
    const headings = screen.getAllByRole('heading', { level: 4 }).map((h) => h.textContent);
    const findOut = headings.indexOf('First, find out who is charging you');
    const cancel = headings.findIndex((h) => h?.startsWith('How to cancel'));
    expect(findOut).toBeGreaterThanOrEqual(0);
    expect(findOut).toBeLessThan(cancel);
    expect(document.body.textContent).toContain('"PMT 009182"');
  });

  it('says which Doppelganger series is killed and that the twin stays', () => {
    kitFor(
      mkCharge({
        id: 'a',
        dates: ['2026-01-28', '2026-02-28', '2026-03-28'],
        monsters: [doppelganger(['b'])],
      }),
      [mkCharge({ id: 'b', monsters: [doppelganger(['a'])] })],
    );
    const text = document.body.textContent ?? '';
    expect(text).toContain('This kills the series billed on the 28th');
    expect(text).toContain('Its twin, billed on the 15th');
    expect(text).toContain('stays');
  });

  it('writes the Vampire price rise into the letter', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Haunt & Stream', monsters: [vampire()] }));
    expect(letter('Cancellation letter')).toContain('from $7.99 to $9.99 (+25.0%)');
    expect(letter('Dispute message')).not.toContain('+25.0%');
  });
});

describe('KillKit letters', () => {
  it("fills today's date, the service, the name and the last 4 digits", () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Wraith Reads' }));
    fireEvent.input(screen.getByLabelText('Your name'), { target: { value: 'Ada Gravewood' } });
    fireEvent.input(screen.getByLabelText('Last 4 digits of the card'), { target: { value: '1234' } });
    const text = letter('Cancellation letter');
    const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    expect(text).toContain(today);
    expect(text).toContain('Please cancel my subscription to Wraith Reads');
    expect(text).toContain('card ending in 1234');
    expect(text).toContain('Ada Gravewood');
    expect(letter('Dispute message')).toContain('card ending in 1234');
  });

  it('keeps visible placeholders for what was not typed', () => {
    kitFor(mkCharge({ id: 'a' }));
    expect(letter('Cancellation letter')).toContain('[Your name]');
    expect(letter('Cancellation letter')).not.toContain('card ending');
  });

  it('rejects last-4 that is not 4 digits and leaves it out of the letter', () => {
    kitFor(mkCharge({ id: 'a' }));
    const input = screen.getByLabelText('Last 4 digits of the card');
    fireEvent.input(input, { target: { value: '12a' } });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toContain('exactly 4 digits');
    expect(letter('Cancellation letter')).not.toContain('card ending');
  });

  it('a Ghost kit never shows the normalised merchant, and its generic steps name nobody', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] }));
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/\bPmt\b/);
    expect(text).toContain('Once you know who it is, sign in to their website and open your account settings.');
  });

  it('a Ghost kit follows the Service name the user types', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] }));
    fireEvent.input(screen.getByLabelText('Service name'), { target: { value: 'Phantom Notes' } });
    const text = document.body.textContent ?? '';
    expect(text).toContain('Sign in to the Phantom Notes website and open your account settings.');
    expect(text).not.toContain("Phantom Notes's");
  });

  it('lets the user rename the service (useful for a Ghost)', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] }));
    const service = screen.getByLabelText<HTMLInputElement>('Service name');
    expect(service.value).toBe('PMT 009182');
    fireEvent.input(service, { target: { value: 'Moonlit Puzzles' } });
    expect(letter('Cancellation letter')).toContain('subscription to Moonlit Puzzles');
  });

  it('copies the letter and says "Copied"', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    kitFor(mkCharge({ id: 'a', merchant: 'Wraith Reads' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy cancellation letter' }));
    await waitFor(() => expect(screen.getAllByRole('status').some((s) => s.textContent === 'Copied')).toBe(true));
    expect(writeText).toHaveBeenCalledWith(letter('Cancellation letter'));
  });

  it('says how to copy by hand when the clipboard is unavailable', async () => {
    vi.stubGlobal('navigator', {});
    kitFor(mkCharge({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy dispute message' }));
    await waitFor(() =>
      expect(screen.getAllByRole('status').some((s) => s.textContent === COPY_UNAVAILABLE_MESSAGE)).toBe(true),
    );
  });

  it('downloads the letter as a .txt named after the service', () => {
    const create = vi.fn(() => 'blob:test');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() }));
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    kitFor(mkCharge({ id: 'a', merchant: 'Haunt & Stream' }));
    fireEvent.click(screen.getByRole('button', { name: 'Download cancellation letter (.txt)' }));
    const link = clicks.mock.contexts[0] as HTMLAnchorElement | undefined;
    expect(link?.download).toBe('cancellation-letter-haunt-stream.txt');
  });
});

describe('KillKit step checklist', () => {
  const stepTitles = (): string[] =>
    [...document.querySelectorAll('.kit-step__title')].map((h) => h.textContent ?? '');
  const progress = (): string => document.querySelector('.kit__progress')?.textContent ?? '';

  it('shows every section as a numbered step; only the first starts open', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] }));
    expect(stepTitles()).toEqual([
      'First, find out who is charging you',
      'How to cancel (general steps)',
      'Fill in the letters',
      'Cancellation letter',
      'Dispute message',
    ]);
    const open = [...document.querySelectorAll<HTMLDetailsElement>('details.kit-step__details')].map((d) => d.open);
    expect(open).toEqual([true, false, false, false, false]);
    expect(progress()).toBe('0 of 5 steps done');
    expect(document.querySelector('ol.kit__checklist')).not.toBeNull();
  });

  it('each step has a Done checkbox named after the step', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Wraith Reads' }));
    expect(screen.getByRole('checkbox', { name: 'Done: How to cancel' })).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'Done: Cancellation letter' })).toBeTruthy();
  });

  it('ticking a step marks it done, collapses it and counts it; unticking opens it again', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Wraith Reads' }));
    const box = screen.getByRole('checkbox', { name: 'Done: How to cancel' });
    const step = box.closest('.kit-step');
    const details = step?.querySelector('details');
    fireEvent.click(box);
    expect((box as HTMLInputElement).checked).toBe(true);
    expect(step?.classList.contains('kit-step--done')).toBe(true);
    expect(details?.open).toBe(false);
    expect(progress()).toBe('1 of 4 steps done');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Done: Fill in the letters' }));
    expect(progress()).toBe('2 of 4 steps done');
    fireEvent.click(box);
    expect(details?.open).toBe(true);
    expect(progress()).toBe('1 of 4 steps done');
  });

  it('ticks are kept in memory only: nothing is written to storage', () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    kitFor(mkCharge({ id: 'a', merchant: 'Wraith Reads' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Done: How to cancel' }));
    expect(setItem).not.toHaveBeenCalled();
  });

  it('a fresh kit starts with nothing ticked', () => {
    kitFor(mkCharge({ id: 'a', merchant: 'Wraith Reads' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Done: How to cancel' }));
    cleanup();
    resetHunt();
    kitFor(mkCharge({ id: 'b', merchant: 'Wraith Reads' }));
    expect(progress()).toBe('0 of 4 steps done');
  });
});

describe('KillKit for a Trap', () => {
  it('names the trial end, lists the reminder download and uses the key', () => {
    const today = new Date(2026, 2, 10);
    vi.useFakeTimers({ now: today, toFake: ['Date'] });
    const trap = createTrap({
      service: 'Vexa Play',
      trialEndDate: '2026-03-15',
      price: 999,
      currency: 'USD',
      interval: 'monthly',
      today,
    });
    startHunt([]);
    addTrap(trap);
    zombify(trap.id);
    const monster = getMonster(trap.id);
    if (!monster) throw new Error('no trap monster');
    render(<KillKit monster={monster} />);
    const text = document.body.textContent ?? '';
    expect(text).toContain('The trial ends on Mar 15, 2026 and then costs $9.99 / month');
    expect(text).toContain('Cancel before Mar 15, 2026');
    expect(screen.getByRole('button', { name: 'Download calendar reminder (.ics)' })).toBeTruthy();
    // A trial has no charges yet: nothing to dispute.
    expect(screen.queryByRole('heading', { name: 'Dispute message' })).toBeNull();
    expect(screen.queryByRole('button', { name: /dispute/i })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Cancellation letter' })).toBeTruthy();
    vi.useRealTimers();
  });

  it('an unknown trial service: generic steps without the statement step, and no dispute', () => {
    const today = new Date(2026, 2, 10);
    vi.useFakeTimers({ now: today, toFake: ['Date'] });
    const trap = createTrap({
      service: 'Phantom Notes',
      trialEndDate: '2026-03-15',
      price: 499,
      currency: 'USD',
      interval: 'monthly',
      today,
    });
    startHunt([]);
    addTrap(trap);
    zombify(trap.id);
    const monster = getMonster(trap.id);
    if (!monster) throw new Error('no trap monster');
    render(<KillKit monster={monster} />);
    const text = document.body.textContent ?? '';
    expect(text).toContain('Sign in to the Phantom Notes website');
    expect(text).not.toContain("Phantom Notes's");
    expect(text).not.toContain('as it appears on your statement');
    expect(screen.queryByRole('heading', { name: 'Dispute message' })).toBeNull();
    vi.useRealTimers();
  });
});
