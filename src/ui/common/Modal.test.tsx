import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { useState } from 'preact/hooks';
import { Modal } from './Modal.js';

function Harness({ dismissible = true }: { dismissible?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <button type="button">Outside</button>
      {open && (
        <Modal labelledBy="t" onClose={() => setOpen(false)} dismissible={dismissible}>
          <h2 id="t">Title</h2>
          <button type="button">One</button>
          <button type="button">Two</button>
        </Modal>
      )}
    </div>
  );
}

function openDialog(): { opener: HTMLElement; dialog: HTMLElement } {
  const opener = screen.getByRole('button', { name: 'Open' });
  opener.focus();
  fireEvent.click(opener);
  return { opener, dialog: screen.getByRole('dialog') };
}

describe('Modal', () => {
  it('is a labelled modal dialog', () => {
    render(<Harness />);
    const { dialog } = openDialog();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Title' })).toBe(dialog);
  });

  it('moves focus into the dialog and locks page scroll', () => {
    render(<Harness />);
    const { dialog } = openDialog();
    expect(document.activeElement).toBe(dialog);
    expect(document.body.classList.contains('modal-open')).toBe(true);
  });

  it('Tab on the last control wraps to the first, Shift+Tab on the first wraps to the last', () => {
    render(<Harness />);
    openDialog();
    const one = screen.getByRole('button', { name: 'One' });
    const two = screen.getByRole('button', { name: 'Two' });
    two.focus();
    fireEvent.keyDown(two, { key: 'Tab' });
    expect(document.activeElement).toBe(one);
    fireEvent.keyDown(one, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(two);
  });

  it('Shift+Tab from the dialog itself goes to the last control', () => {
    render(<Harness />);
    const { dialog } = openDialog();
    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Two' }));
  });

  it('pulls focus back when it escapes to the page behind', () => {
    render(<Harness />);
    const { dialog } = openDialog();
    screen.getByRole('button', { name: 'Outside' }).focus();
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('Esc closes the dialog and focus returns to the opener', async () => {
    render(<Harness />);
    const { opener, dialog } = openDialog();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.body.classList.contains('modal-open')).toBe(false);
    await waitFor(() => expect(document.activeElement).toBe(opener));
  });

  it('Esc still closes it when focus has fallen to <body> (the focused control was removed)', () => {
    render(<Harness />);
    openDialog();
    (document.activeElement as HTMLElement | null)?.blur();
    expect(document.activeElement).toBe(document.body);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('with two dialogs open, Esc closes only the top one', () => {
    function Stacked() {
      const [outer, setOuter] = useState(true);
      const [inner, setInner] = useState(true);
      return (
        <>
          {outer && (
            <Modal labelledBy="outer" onClose={() => setOuter(false)}>
              <h2 id="outer">Outer</h2>
            </Modal>
          )}
          {inner && (
            <Modal labelledBy="inner" onClose={() => setInner(false)}>
              <h2 id="inner">Inner</h2>
            </Modal>
          )}
        </>
      );
    }
    render(<Stacked />);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Inner' })).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Outer' })).toBeTruthy();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a non-dismissible dialog ignores Esc on <body> too', () => {
    render(<Harness dismissible={false} />);
    openDialog();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeNull();
  });

  it('a click on the backdrop closes it, a click inside does not', () => {
    render(<Harness />);
    const { dialog } = openDialog();
    fireEvent.mouseDown(dialog);
    expect(screen.queryByRole('dialog')).not.toBeNull();
    fireEvent.mouseDown(dialog.parentElement as HTMLElement);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('a non-dismissible dialog ignores Esc and the backdrop', () => {
    render(<Harness dismissible={false} />);
    const { dialog } = openDialog();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    fireEvent.mouseDown(dialog.parentElement as HTMLElement);
    expect(screen.queryByRole('dialog')).not.toBeNull();
  });
});
