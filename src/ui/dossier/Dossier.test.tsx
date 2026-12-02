import { describe, it, expect, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { Dossier } from './Dossier.js';
import { getMonster, monsters, resetHunt, saved, startHunt, tame, zombify } from '../../monsters/monsterStore.js';
import { closeDossier, dossierView, openDossier, openMonsterId } from '../uiState.js';
import { doppelganger, ghost, mkCharge, mkTxn, vampire } from '../../test/factories.js';
import type { RecurringCharge } from '../../detection/types.js';
import { createTrap } from '../../detection/trap.js';
import { addTrap } from '../../traps/trapStore.js';

/** Renders the dossier for the open monster, re-rendering as the store changes (as App does). */
function Host() {
  const id = openMonsterId.value;
  const monster = id ? getMonster(id) : undefined;
  return (
    <div>
      <button type="button" id="grave-a">
        grave
      </button>
      {monster && <Dossier monster={monster} />}
    </div>
  );
}

function open(charge: RecurringCharge, others: RecurringCharge[] = []): void {
  startHunt([charge, ...others]);
  openDossier(charge.id);
  render(<Host />);
}

const dialogText = (): string => screen.getByRole('dialog').textContent ?? '';

beforeEach(() => {
  closeDossier();
  resetHunt();
});

describe('Dossier content', () => {
  it('is a labelled dialog titled with the service name', () => {
    open(mkCharge({ id: 'a', merchant: 'Wraith Reads' }));
    expect(screen.getByRole('dialog', { name: 'Wraith Reads' })).toBeTruthy();
  });

  it('keeps every charge behind "Show all N charges", closed at first', () => {
    open(mkCharge({ id: 'a', dates: ['2026-01-15', '2026-02-15', '2026-03-15', '2026-04-15'] }));
    const summary = screen.getByText('Show all 4 charges');
    expect(summary.tagName.toLowerCase()).toBe('summary');
    expect(summary.closest('details')?.open).toBe(false);
    expect(screen.getByRole('heading', { name: 'Every charge' })).toBeTruthy();
  });

  it('lists every charge with its date', () => {
    open(mkCharge({ id: 'a', dates: ['2026-01-15', '2026-02-15', '2026-03-15', '2026-04-15'] }));
    const rows = screen.getAllByRole('row');
    expect(rows).toHaveLength(1 + 4);
    expect(dialogText()).toContain('Jan 15, 2026');
    expect(dialogText()).toContain('Apr 15, 2026');
  });

  it('explains a Vampire: from → to, percent, date span, and a price chart', () => {
    open(
      mkCharge({
        id: 'a',
        merchant: 'Haunt & Stream',
        dates: ['2026-01-03', '2026-05-03', '2026-10-03'],
        monsters: [vampire({ from: 799, to: 999, percent: 25, startDate: '2026-01-03', endDate: '2026-10-03' })],
      }),
    );
    const text = dialogText();
    expect(text).toContain('$7.99');
    expect(text).toContain('$9.99');
    expect(text).toContain('+25.0%');
    expect(text).toContain('Jan 3, 2026');
    expect(text).toContain('Oct 3, 2026');
    const chart = screen.getByRole('img', { name: /Price history/ });
    expect(chart.tagName.toLowerCase()).toBe('svg');
  });

  it('draws the chart in the original currency when there is one', () => {
    const charge = mkCharge({
      id: 'a',
      currency: 'GBP',
      dates: ['2026-01-03', '2026-02-03', '2026-03-03'],
      monsters: [vampire({ from: 1699, to: 1999, currency: 'USD', percent: 17.7 })],
    });
    charge.transactions = charge.transactions.map((t, i) => ({
      ...t,
      amount: -1423 - i,
      originalAmount: [-1699, -1799, -1999][i] ?? -1999,
      originalCurrency: 'USD',
    }));
    open(charge);
    const chart = screen.getByRole('img', { name: /Price history/ });
    expect(chart.getAttribute('aria-label')).toContain('$16.99');
    expect(chart.getAttribute('aria-label')).toContain('$19.99');
  });

  it('shows no chart for a charge that is not a Vampire', () => {
    open(mkCharge({ id: 'a', monsters: [ghost()] }));
    expect(screen.queryByRole('img', { name: /Price history/ })).toBeNull();
  });

  it('explains a Doppelganger: the linked groups in the same period', () => {
    const a = mkCharge({
      id: 'a',
      merchant: 'Grimbyte Cloud',
      dates: ['2026-01-15', '2026-02-15'],
      monsters: [doppelganger(['b'])],
      doppelgangerIds: ['b'],
    });
    const b = mkCharge({
      id: 'b',
      merchant: 'Grimbyte Cloud',
      amount: 999,
      dates: ['2026-01-28', '2026-02-28'],
      monsters: [doppelganger(['a'])],
    });
    open(a, [b]);
    const text = dialogText();
    expect(text).toContain('also being charged here');
    expect(text).toContain('$9.99 / month');
    expect(text).toContain('Jan 28, 2026 to Feb 28, 2026');
  });

  it('explains a double charge with its dates', () => {
    open(mkCharge({ id: 'a', monsters: [doppelganger([], ['2026-02-15'])] }));
    expect(dialogText()).toContain('charged twice for the same amount');
    expect(dialogText()).toContain('Feb 15, 2026');
  });

  it('explains a Ghost with the agreed wording and the raw descriptor, never "fraud"', () => {
    open(mkCharge({ id: 'a', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] }));
    expect(dialogText()).toContain('Unknown recurring charge — check it.');
    expect(screen.getByText('PMT 009182', { selector: 'code' })).toBeTruthy();
    expect(dialogText()).not.toMatch(/fraud/i);
  });

  it('titles a Ghost with its raw statement text, not the normalised name', () => {
    open(mkCharge({ id: 'a', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] }));
    expect(screen.getByRole('heading', { level: 2, name: 'PMT 009182' })).toBeTruthy();
  });

  it('shows the currency-conversion note when present', () => {
    open(mkCharge({ id: 'a', amountNote: 'Amount changed — may be currency conversion' }));
    expect(screen.getByRole('note').textContent).toBe('Amount changed — may be currency conversion');
  });

  it('shows no note when there is none', () => {
    open(mkCharge({ id: 'a' }));
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('lists related refunds', () => {
    open(
      mkCharge({
        id: 'a',
        relatedRefunds: [mkTxn('2026-03-25', 4500, 'Refund Crypt Fitness', { refund: true })],
      }),
    );
    expect(screen.getByRole('heading', { name: 'Refunds and credits' })).toBeTruthy();
    expect(dialogText()).toContain('Mar 25, 2026');
    expect(dialogText()).toContain('$45.00');
  });

  it('a charge with no data-derived type is dormant and says why it cannot know more', () => {
    open(mkCharge({ id: 'a' }));
    expect(screen.getByRole('heading', { name: /Dormant/ })).toBeTruthy();
    expect(dialogText()).toContain('cannot show whether you use something');
  });

  it('never claims usage, fraud or a trial end date', () => {
    open(mkCharge({ id: 'a', monsters: [ghost(), vampire()] }));
    expect(dialogText()).not.toMatch(/fraud|you use it|trial ends|free trial/i);
  });
});

describe('Interrogation', () => {
  it('asks "Do you still use it?" with Yes and No', () => {
    open(mkCharge({ id: 'a' }));
    expect(screen.getByRole('heading', { name: 'Do you still use it?' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Yes/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^No/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Kill/ })).toBeNull();
  });

  it('Yes tames it: it is never counted as saved', () => {
    open(mkCharge({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: /^Yes/ }));
    expect(monsters.value[0]?.state).toBe('tamed');
    expect(dialogText()).toContain('never counted as saved');
    expect(saved.value).toEqual([]);
    expect(screen.queryByRole('button', { name: /^Kill/ })).toBeNull();
  });

  it('No makes it a Zombie and reveals Kill', () => {
    open(mkCharge({ id: 'a', monsters: [ghost()] }));
    fireEvent.click(screen.getByRole('button', { name: /^No/ }));
    expect(monsters.value[0]?.types).toEqual(['Ghost', 'Zombie']);
    expect(screen.getByRole('button', { name: /^Kill it with salt/ })).toBeTruthy();
    expect(dialogText()).toContain('You said you don\'t use it');
  });

  it('after "No" the heading changes from the question to the Zombie state, and gets focus', async () => {
    open(mkCharge({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: /^No/ }));
    const heading = screen.getByRole('heading', { level: 3, name: 'It is a Zombie now' });
    expect(screen.queryByRole('heading', { name: 'Do you still use it?' })).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(heading));
  });

  it('after "Yes" the heading says Tamed', () => {
    open(mkCharge({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: /^Yes/ }));
    expect(screen.getByRole('heading', { level: 3, name: 'Tamed' })).toBeTruthy();
  });

  it('asks a Ghost "Do you recognise this charge?"', () => {
    open(mkCharge({ id: 'a', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] }));
    expect(screen.getByRole('heading', { name: 'Do you recognise this charge?' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Yes, I know it and still use it' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: "No, I don't recognise it" }));
    expect(monsters.value[0]?.state).toBe('zombie');
    expect(screen.getByRole('heading', { name: 'It is a Zombie now' })).toBeTruthy();
  });

  it('taming can be undone', () => {
    open(mkCharge({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: /^Yes/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo taming' }));
    expect(monsters.value[0]?.state).toBe('dormant');
    expect(screen.getByRole('button', { name: /^Yes/ })).toBeTruthy();
  });

  it('a tamed monster can change its answer', () => {
    open(mkCharge({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: /^Yes/ }));
    fireEvent.click(screen.getByRole('button', { name: "Actually, I don't use it" }));
    expect(monsters.value[0]?.state).toBe('zombie');
  });

  it('a Zombie can change its answer back to tamed', () => {
    open(mkCharge({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: /^No/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Actually, I still use it' }));
    expect(monsters.value[0]?.state).toBe('tamed');
  });

  it('a Ghost takes back its "No" with "Actually, I know this charge"', () => {
    open(mkCharge({ id: 'a', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] }));
    fireEvent.click(screen.getByRole('button', { name: "No, I don't recognise it" }));
    expect(screen.queryByRole('button', { name: 'Actually, I still use it' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Actually, I know this charge' }));
    expect(monsters.value[0]?.state).toBe('tamed');
  });

  it('a Trap takes back its "No" with "Actually, I\'ll keep it"', () => {
    const today = new Date();
    const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 5);
    const iso = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`;
    const trap = createTrap({ service: 'Vexa Play', trialEndDate: iso, price: 999, currency: 'USD', interval: 'monthly' });
    startHunt([]);
    addTrap(trap);
    openDossier(trap.id);
    render(<Host />);
    fireEvent.click(screen.getByRole('button', { name: "No, I won't keep it" }));
    expect(screen.queryByRole('button', { name: 'Actually, I still use it' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: "Actually, I'll keep it" }));
    expect(getMonster(trap.id)?.state).toBe('tamed');
  });
});

describe('Kill view', () => {
  function toKillView(charge: RecurringCharge): void {
    open(charge);
    fireEvent.click(screen.getByRole('button', { name: /^No/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Kill it with/ }));
  }

  it.each([
    ['Vampire', [vampire()], 'Wooden stake'],
    ['Ghost', [ghost()], 'Salt'],
    ['Doppelganger', [doppelganger(['b'])], 'Mirror'],
    ['Zombie only', [], 'Silver'],
  ])('%s gets the right weapon', (_label, found, weapon) => {
    toKillView(mkCharge({ id: 'a', monsters: found }));
    expect(screen.getByRole('heading', { level: 2, name: /^Kill / })).toBeTruthy();
    expect(screen.getByText(weapon, { selector: 'strong' })).toBeTruthy();
  });

  it('a data-derived type wins over Zombie', () => {
    toKillView(mkCharge({ id: 'a', monsters: [ghost(), vampire()] }));
    expect(screen.getByText('Wooden stake', { selector: 'strong' })).toBeTruthy();
  });

  it('fills the kill-kit slot with a recipe and both letters', () => {
    toKillView(mkCharge({ id: 'a' }));
    const slot = screen.getByRole('dialog').querySelector('[data-slot="kill-kit"]');
    expect(slot).not.toBeNull();
    expect(screen.getByRole('heading', { name: /^How to cancel/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Cancellation letter' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Dispute message' })).toBeTruthy();
  });

  it('"I cancelled it" turns it to dust and raises the saved counter by its annual cost', () => {
    toKillView(mkCharge({ id: 'a', amount: 1000 }));
    fireEvent.click(screen.getByRole('button', { name: 'I cancelled it' }));
    expect(monsters.value[0]?.state).toBe('killed');
    expect(saved.value).toEqual([{ currency: 'USD', minor: 12000, count: 1 }]);
    expect(screen.getByRole('heading', { name: /is dust/ })).toBeTruthy();
    expect(dialogText()).toContain('$120.00 a year is saved');
  });

  it('undo kill brings the Zombie back and lowers the counter', () => {
    toKillView(mkCharge({ id: 'a', amount: 1000 }));
    fireEvent.click(screen.getByRole('button', { name: 'I cancelled it' }));
    fireEvent.click(screen.getByRole('button', { name: 'Undo kill' }));
    expect(monsters.value[0]?.state).toBe('zombie');
    expect(saved.value).toEqual([]);
    expect(screen.getByRole('button', { name: 'I cancelled it' })).toBeTruthy();
  });

  it('Back returns to the dossier', () => {
    toKillView(mkCharge({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back to the dossier' }));
    expect(dossierView.value).toBe('dossier');
    expect(screen.getByRole('heading', { name: 'It is a Zombie now' })).toBeTruthy();
  });
});

describe('Dossier dialog behaviour', () => {
  it('Esc closes it and focus returns to the grave', async () => {
    open(mkCharge({ id: 'a' }));
    const grave = document.getElementById('grave-a') as HTMLElement;
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(openMonsterId.value).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(document.activeElement).toBe(grave));
  });

  it('puts focus on the title when it opens', () => {
    open(mkCharge({ id: 'a', merchant: 'Wraith Reads' }));
    expect((document.activeElement as HTMLElement).textContent).toBe('Wraith Reads');
  });

  it('Close button closes it', () => {
    open(mkCharge({ id: 'a' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(openMonsterId.value).toBeNull();
  });

  it('keeps showing the right state when the store changes underneath', () => {
    open(mkCharge({ id: 'a' }));
    void act(() => zombify('a'));
    expect(screen.getByRole('button', { name: /^Kill it with/ })).toBeTruthy();
    void act(() => tame('a'));
    expect(screen.queryByRole('button', { name: /^Kill it with/ })).toBeNull();
  });
});
