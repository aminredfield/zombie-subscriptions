import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { MoreMenu } from './MoreMenu.js';
import { Hud } from './Hud.js';
import { isPhone } from '../common/viewport.js';
import { kill, resetHunt, startHunt, zombify } from '../../monsters/monsterStore.js';
import { mkCharge } from '../../test/factories.js';

function setup() {
  const undo = vi.fn();
  const startOver = vi.fn();
  render(
    <div>
      <MoreMenu
        items={[
          { label: 'Undo kill of Crypt Fitness', onSelect: undo },
          { label: 'Start over', onSelect: startOver },
        ]}
      />
      <button type="button">Outside</button>
    </div>,
  );
  const button = screen.getByRole('button', { name: 'More' });
  return { undo, startOver, button };
}

const items = (): HTMLElement[] => screen.getAllByRole('menuitem');

describe('MoreMenu', () => {
  it('is a closed menu button to start with', () => {
    const { button } = setup();
    expect(button.getAttribute('aria-haspopup')).toBe('menu');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('a click opens it and focuses the first item', async () => {
    const { button } = setup();
    fireEvent.click(button);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menu', { name: 'More' })).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(items()[0]));
  });

  it('ArrowDown on the button opens on the first item, ArrowUp on the last', async () => {
    const { button } = setup();
    fireEvent.keyDown(button, { key: 'ArrowUp' });
    await waitFor(() => expect(document.activeElement).toBe(items()[1]));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    fireEvent.keyDown(button, { key: 'ArrowDown' });
    await waitFor(() => expect(document.activeElement).toBe(items()[0]));
  });

  it('arrow keys move with wrapping; Home and End jump', async () => {
    const { button } = setup();
    fireEvent.click(button);
    await waitFor(() => expect(document.activeElement).toBe(items()[0]));
    const menu = screen.getByRole('menu');
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items()[1]);
    fireEvent.keyDown(menu, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(items()[0]);
    fireEvent.keyDown(menu, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(items()[1]);
    fireEvent.keyDown(menu, { key: 'Home' });
    expect(document.activeElement).toBe(items()[0]);
    fireEvent.keyDown(menu, { key: 'End' });
    expect(document.activeElement).toBe(items()[1]);
  });

  it('Escape closes it and puts focus back on the button', async () => {
    const { button } = setup();
    fireEvent.click(button);
    await waitFor(() => expect(document.activeElement).toBe(items()[0]));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('Tab closes it without trapping focus', async () => {
    const { button } = setup();
    fireEvent.click(button);
    await waitFor(() => expect(document.activeElement).toBe(items()[0]));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Tab' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('choosing an item runs it, closes the menu and returns focus to the button', async () => {
    const { button, startOver } = setup();
    fireEvent.click(button);
    await waitFor(() => expect(document.activeElement).toBe(items()[0]));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Start over' }));
    expect(startOver).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('a click outside closes it', () => {
    const { button } = setup();
    fireEvent.click(button);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside' }));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('menu items are not in the Tab order (roving focus)', () => {
    const { button } = setup();
    fireEvent.click(button);
    for (const item of items()) expect(item.getAttribute('tabindex')).toBe('-1');
  });
});

describe('Hud on a phone', () => {
  beforeEach(() => {
    resetHunt();
    isPhone.value = true;
  });
  afterEach(() => {
    isPhone.value = false;
    resetHunt();
  });

  it('shows the counter, End the hunt and More; Undo and Start over live in the menu', async () => {
    startHunt([mkCharge({ id: 'a', merchant: 'Crypt Fitness', amount: 4500 })]);
    zombify('a');
    kill('a');
    render(<Hud />);
    expect(screen.getByTestId('saved-counter').textContent).toBe('Saved per year: $540.00');
    expect(screen.getByRole('button', { name: 'End the hunt' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Start over' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Undo/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('menuitem', { name: 'Undo kill of Crypt Fitness' })),
    );
    expect(screen.getByRole('menuitem', { name: 'Start over' })).toBeTruthy();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Undo kill of Crypt Fitness' }));
    expect(screen.getByTestId('saved-counter').textContent).toBe('Saved per year: Nothing yet');
  });

  it('on a desktop the buttons stay visible and there is no More menu', () => {
    isPhone.value = false;
    startHunt([mkCharge({ id: 'a' })]);
    render(<Hud />);
    expect(screen.getByRole('button', { name: 'Start over' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'More' })).toBeNull();
  });
});
