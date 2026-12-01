import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/preact';
import { GraveRow } from './GraveRow.js';
import { getMonster, resetHunt, startHunt } from '../../monsters/monsterStore.js';
import { createTrap } from '../../detection/trap.js';
import { addTrap } from '../../traps/trapStore.js';
import { doppelganger, ghost, mkCharge } from '../../test/factories.js';
import type { Monster } from '../../monsters/Monster.js';

function monsterFor(id: string): Monster {
  const m = getMonster(id);
  if (!m) throw new Error(`no monster ${id}`);
  return m;
}

beforeEach(() => resetHunt());
afterEach(() => vi.useRealTimers());

describe('GraveRow', () => {
  it('tells two graves with the same name apart by billing day, in the accessible name too', () => {
    startHunt([
      mkCharge({ id: 'a', monsters: [doppelganger(['b'])] }),
      mkCharge({ id: 'b', dates: ['2026-01-28', '2026-02-28', '2026-03-28'], monsters: [doppelganger(['a'])] }),
    ]);
    render(
      <>
        <GraveRow monster={monsterFor('a')} />
        <GraveRow monster={monsterFor('b')} />
      </>,
    );
    expect(screen.getByRole('button', { name: /^Grimbyte Cloud billed on the 15th / })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Grimbyte Cloud billed on the 28th / })).toBeTruthy();
  });

  it('shows a Ghost by its raw statement text', () => {
    startHunt([mkCharge({ id: 'g', merchant: 'Pmt', rawDescriptor: 'PMT 009182', monsters: [ghost()] })]);
    render(<GraveRow monster={monsterFor('g')} />);
    const grave = screen.getByRole('button', { name: /^PMT 009182 / });
    expect(grave.getAttribute('aria-label')).toBeNull();
    expect(grave.textContent).not.toMatch(/^Pmt /);
  });

  it('shows a Trap with its countdown and what it would cost per year', () => {
    const today = new Date(2026, 2, 10, 12);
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
    render(<GraveRow monster={monsterFor(trap.id)} />);
    const grave = screen.getByRole('button', { name: /^Vexa Play / });
    expect(grave.textContent).toContain('Converts to paid in 5 days');
    expect(grave.textContent).toContain('would cost $119.88 / year');
    expect(grave.textContent).toContain('Trap');
  });
});
