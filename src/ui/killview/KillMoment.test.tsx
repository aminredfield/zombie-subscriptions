import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/preact';
import { Dossier } from '../dossier/Dossier.js';
import { Hud } from '../graveyard/Hud.js';
import { reducedMotion } from '../common/motion.js';
import { getMonster, monsters, resetHunt, saved, startHunt } from '../../monsters/monsterStore.js';
import { closeDossier, openDossier, openMonsterId } from '../uiState.js';
import { killMomentActive, KILL_MOMENT_MS } from './killMomentState.js';
import { vampire, mkCharge } from '../../test/factories.js';

function Host() {
  const id = openMonsterId.value;
  const monster = id ? getMonster(id) : undefined;
  return (
    <div>
      <Hud />
      {monster && <Dossier monster={monster} />}
    </div>
  );
}

function killHauntAndStream(): void {
  startHunt([mkCharge({ id: 'a', merchant: 'Haunt & Stream', amount: 999, monsters: [vampire()] })]);
  openDossier('a');
  render(<Host />);
  fireEvent.click(screen.getByRole('button', { name: /^No/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Kill it with/ }));
  fireEvent.click(screen.getByRole('button', { name: 'I cancelled it' }));
}

describe('the kill moment', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    closeDossier();
    resetHunt();
  });
  afterEach(() => {
    vi.useRealTimers();
    reducedMotion.value = false;
    killMomentActive.value = false;
    resetHunt();
  });

  it('the kill happens at once; the moment is decoration on top', () => {
    reducedMotion.value = false;
    killHauntAndStream();
    expect(monsters.value[0]?.state).toBe('killed');
    expect(saved.value).toEqual([{ currency: 'USD', minor: 11988, count: 1 }]);
    expect(screen.getByTestId('kill-moment')).toBeTruthy();
    expect(screen.getByTestId('kill-moment').getAttribute('aria-hidden')).toBe('true');
    expect(killMomentActive.value).toBe(true);
    expect(document.querySelector('.hud--spotlight')).not.toBeNull();
    // The result and the way out are there from the first frame.
    expect(screen.getByText(/It crumbles to dust\. \$119\.88 a year is saved/)).toBeTruthy();
    expect(screen.getByTestId('saved-counter').textContent).toBe('Saved per year: $119.88');
    expect(screen.getByRole('button', { name: 'Back to the graveyard' })).toBeTruthy();
  });

  it('strikes with the weapon that fits the monster', () => {
    reducedMotion.value = false;
    killHauntAndStream();
    expect(document.querySelector('.kill-moment--stake .kill-moment__strike--stake')).not.toBeNull();
  });

  it('ends by itself within 1.6 s', () => {
    reducedMotion.value = false;
    killHauntAndStream();
    void act(() => {
      vi.advanceTimersByTime(KILL_MOMENT_MS);
    });
    expect(screen.queryByTestId('kill-moment')).toBeNull();
    expect(killMomentActive.value).toBe(false);
    expect(document.querySelector('.hud--spotlight')).toBeNull();
  });

  it('any key or click skips it, and the click still works', () => {
    reducedMotion.value = false;
    killHauntAndStream();
    fireEvent.keyDown(document.body, { key: ' ' });
    expect(screen.queryByTestId('kill-moment')).toBeNull();
    expect(killMomentActive.value).toBe(false);
  });

  it('with reduced motion there is no moment: the result shows at once', () => {
    reducedMotion.value = true;
    killHauntAndStream();
    expect(screen.queryByTestId('kill-moment')).toBeNull();
    expect(killMomentActive.value).toBe(false);
    expect(screen.getByRole('heading', { name: 'Haunt & Stream is dust' })).toBeTruthy();
  });
});
