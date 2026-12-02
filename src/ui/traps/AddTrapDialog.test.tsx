import { describe, it, expect, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/preact';
import { AddTrapDialog } from './AddTrapDialog.js';
import { traps } from '../../traps/trapStore.js';
import { monsters, resetHunt, startHunt } from '../../monsters/monsterStore.js';
import { trapDialogOpen } from '../uiState.js';
import { addDaysIso, todayIso } from '../../utils/date.js';
import { SAMPLE_SERVICE, sampleSignupEmail, sampleTrialEnd } from '../../traps/sampleEmail.js';
import { parseSignupEmail } from '../../traps/parseSignupEmail.js';

function inDays(days: number): string {
  return addDaysIso(todayIso(new Date()), days);
}

function openDialog(): void {
  startHunt([]);
  trapDialogOpen.value = true;
  render(<AddTrapDialog />);
}

const field = (label: string): HTMLInputElement => screen.getByLabelText<HTMLInputElement>(label);

beforeEach(() => {
  resetHunt();
  trapDialogOpen.value = false;
});

describe('AddTrapDialog', () => {
  it('is a labelled dialog with every manual field', () => {
    openDialog();
    expect(screen.getByRole('dialog', { name: 'Add a trap' })).toBeTruthy();
    for (const label of ['Service name', 'Trial ends on', 'Price after the trial', 'Currency']) {
      expect(field(label)).toBeTruthy();
    }
    expect(screen.getByRole('radio', { name: 'Monthly' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Yearly' })).toBeTruthy();
  });

  it('shows the form first; the email paste waits behind a closed disclosure', () => {
    openDialog();
    const summary = screen.getByText('Have the signup email? Paste it to fill the form');
    const disclosure = summary.closest('details');
    expect(disclosure?.open).toBe(false);
    const service = field('Service name');
    expect(service.compareDocumentPosition(disclosure as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.querySelector('.segmented')).not.toBeNull();
    expect(screen.getByRole('dialog').querySelectorAll('form > p').length).toBeLessThanOrEqual(2);
  });

  it('fills the form from a pasted email but saves nothing until Add', () => {
    openDialog();
    const end = inDays(5);
    fireEvent.input(field('Email text (optional)'), {
      target: {
        value: `Welcome to Vexa Play! Your free trial ends on ${end}. After that you will be charged $9.99 per month.`,
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Fill the form from this email' }));
    expect(field('Trial ends on').value).toBe(end);
    expect(field('Price after the trial').value).toBe('9.99');
    expect(field('Currency').value).toBe('USD');
    expect(screen.getByRole('radio', { name: 'Monthly' })).toHaveProperty('checked', true);
    expect(screen.getByText(/Nothing is saved until you press Add/)).toBeTruthy();
    expect(traps.value).toEqual([]);

    if (field('Service name').value === '') fireEvent.input(field('Service name'), { target: { value: 'Vexa Play' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(traps.value).toHaveLength(1);
    expect(trapDialogOpen.value).toBe(false);
    expect(monsters.value.map((m) => m.types)).toEqual([['Trap']]);
  });

  it('the sample signup email pastes a SYNTHETIC email and fills the form, but adds nothing until Add', () => {
    openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Use a sample signup email' }));
    const pasted = field('Email text (optional)').value;
    expect(pasted).toMatch(/^SYNTHETIC SAMPLE/);
    expect(pasted).toContain(`Welcome to ${SAMPLE_SERVICE}!`);
    expect(field('Service name').value).toBe(SAMPLE_SERVICE);
    expect(field('Trial ends on').value).toBe(inDays(14));
    expect(field('Price after the trial').value).toBe('7.99');
    expect(field('Currency').value).toBe('USD');
    expect(screen.getByRole('radio', { name: 'Monthly' })).toHaveProperty('checked', true);
    expect(screen.getByText(/Nothing is saved until you press Add/)).toBeTruthy();
    expect(traps.value).toEqual([]);
    expect(monsters.value).toEqual([]);
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(traps.value).toHaveLength(1);
    expect(traps.value[0]).toMatchObject({ service: SAMPLE_SERVICE, price: 799, currency: 'USD', interval: 'monthly' });
  });

  it('rejects a trial end date in the past, marks the field and keeps the dialog open', () => {
    openDialog();
    fireEvent.input(field('Service name'), { target: { value: 'Vexa Play' } });
    fireEvent.input(field('Trial ends on'), { target: { value: inDays(-1) } });
    fireEvent.input(field('Price after the trial'), { target: { value: '9.99' } });
    fireEvent.input(field('Currency'), { target: { value: 'USD' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(field('Trial ends on').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByRole('alert').textContent).toMatch(/past/i);
    expect(traps.value).toEqual([]);
    expect(trapDialogOpen.value).toBe(true);
  });

  it('reports every empty field at once', () => {
    openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(4);
    expect(document.activeElement).toBe(field('Service name'));
  });

  it('adds a yearly trap', () => {
    openDialog();
    fireEvent.input(field('Service name'), { target: { value: 'Bonelight Studio' } });
    fireEvent.input(field('Trial ends on'), { target: { value: inDays(10) } });
    fireEvent.input(field('Price after the trial'), { target: { value: '59' } });
    fireEvent.input(field('Currency'), { target: { value: 'eur' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Yearly' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(traps.value[0]).toMatchObject({ service: 'Bonelight Studio', price: 5900, currency: 'EUR', interval: 'yearly' });
    expect(monsters.value[0]?.charge.annualCost).toBe(5900);
  });

  it('the sample email always ends its trial 14 days out, across month and year ends', () => {
    for (const now of [new Date(2026, 0, 20), new Date(2026, 11, 25), new Date(2028, 1, 20)]) {
      const guess = parseSignupEmail(sampleSignupEmail(now));
      expect(guess.trialEndDate).toBe(sampleTrialEnd(now));
      expect(sampleTrialEnd(now)).toBe(addDaysIso(todayIso(now), 14));
      expect(guess).toMatchObject({ service: SAMPLE_SERVICE, price: 799, currency: 'USD', interval: 'monthly' });
    }
  });

  it('Cancel closes without adding', () => {
    openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(trapDialogOpen.value).toBe(false);
    expect(traps.value).toEqual([]);
  });
});
