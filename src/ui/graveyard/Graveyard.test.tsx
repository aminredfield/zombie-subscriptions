import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/preact';
import { Graveyard } from './Graveyard.js';
import { BLANK, odometerCells } from './Odometer.js';
import { reducedMotion } from '../common/motion.js';
import { resetHunt, startHunt } from '../../monsters/monsterStore.js';
import { ghost, mkCharge, vampire } from '../../test/factories.js';

const charges = () => [
  mkCharge({ id: 'plain', merchant: 'Crypt Fitness', amount: 4500 }),
  mkCharge({ id: 'vamp', merchant: 'Haunt & Stream', amount: 999, monsters: [vampire()] }),
  mkCharge({ id: 'ghost', merchant: 'Pmt', rawDescriptor: 'PMT 009182', amount: 499, monsters: [ghost()] }),
  mkCharge({ id: 'plain2', merchant: 'Wraith Reads', amount: 1399 }),
];

const graveNames = (root: HTMLElement): string[] =>
  [...root.querySelectorAll('.grave__name')].map((n) => n.textContent ?? '');

describe('Graveyard order and sections', () => {
  beforeEach(() => {
    reducedMotion.value = true;
    resetHunt();
  });
  afterEach(() => {
    reducedMotion.value = false;
    resetHunt();
  });

  it('shows graves with a monster first, by annual cost, then the sleeping regular subscriptions', () => {
    startHunt(charges());
    render(<Graveyard />);
    const monstersList = screen.getByRole('list', { name: 'Graves' });
    expect(graveNames(monstersList)).toEqual(['Haunt & Stream', 'PMT 009182']);
    const sleeping = screen.getByRole('region', { name: 'Sleeping (regular subscriptions)' });
    expect(graveNames(sleeping)).toEqual(['Crypt Fitness', 'Wraith Reads']);
    expect(within(sleeping).getAllByRole('button').every((b) => b.classList.contains('grave--sleeping'))).toBe(true);
  });

  it('monster graves come before the sleeping section in the document', () => {
    startHunt(charges());
    render(<Graveyard />);
    const haunt = screen.getByRole('button', { name: /^Haunt & Stream / });
    const crypt = screen.getByRole('button', { name: /^Crypt Fitness / });
    expect(haunt.compareDocumentPosition(crypt) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('with no regular subscriptions there is no Sleeping section', () => {
    startHunt([mkCharge({ id: 'vamp', monsters: [vampire()] })]);
    render(<Graveyard />);
    expect(screen.queryByRole('region', { name: /Sleeping/ })).toBeNull();
  });
});

describe('Graveyard rising', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    reducedMotion.value = false;
    resetHunt();
  });
  afterEach(() => {
    vi.useRealTimers();
    resetHunt();
  });

  it('graves rise one by one with dirt, and any key reveals them all at once', () => {
    startHunt(charges());
    render(<Graveyard />);
    expect(document.querySelectorAll('.grave')).toHaveLength(0);
    void act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(document.querySelectorAll('.grave')).toHaveLength(1);
    expect(document.querySelector('.grave-plot.anim-rise .dirt')).not.toBeNull();
    fireEvent.keyDown(document.body, { key: 'x' });
    expect(document.querySelectorAll('.grave')).toHaveLength(4);
    expect(screen.getByText('All graves have risen.')).toBeTruthy();
  });

  it('a click anywhere reveals them all too, and the click still lands', () => {
    startHunt(charges());
    render(<Graveyard />);
    fireEvent.pointerDown(document.body);
    expect(document.querySelectorAll('.grave')).toHaveLength(4);
  });

  it('the stone tilts on its own button; the rise sits on the plot so the tilt is not overridden', () => {
    startHunt(charges());
    render(<Graveyard />);
    fireEvent.pointerDown(document.body);
    const grave = screen.getByRole('button', { name: /^Haunt & Stream / });
    expect(grave.classList.contains('anim-rise')).toBe(false);
    expect(grave.closest('li')?.classList.contains('anim-rise')).toBe(true);
    expect(grave.querySelector('.eye-glow')).not.toBeNull();
  });
});

describe('odometerCells', () => {
  it('splits digits into reels and keeps other characters', () => {
    expect(odometerCells('$119.88').map((c) => c.digit)).toEqual([null, 1, 1, 9, null, 8, 8]);
  });

  it('keys columns from the right, so a new leading digit keeps the others in place', () => {
    const before = odometerCells('$59.88').map((c) => c.key);
    const after = odometerCells('$159.88').map((c) => c.key);
    expect(after.slice(-5)).toEqual(before.slice(-5));
  });

  it('before it is ready every reel sits on 0, so the first amount rolls up', () => {
    expect(odometerCells('$9.99', false).map((c) => c.digit)).toEqual([null, 0, null, 0, 0]);
  });

  it('before it is ready leading digits are blank, so a fresh amount reads $0.00, never $000.00', () => {
    expect(odometerCells('$119.88', false).map((c) => c.digit)).toEqual([null, BLANK, BLANK, 0, null, 0, 0]);
  });
});
