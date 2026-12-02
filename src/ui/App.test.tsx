import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { App } from './App.js';
import { reducedMotion } from './common/motion.js';
import { startOver } from './uiState.js';
import { beginSession, phase } from '../monsters/parseSession.js';

const counter = (): string => screen.getByTestId('saved-counter').textContent ?? '';

describe('App flow (jsdom, instant motion)', () => {
  beforeEach(() => {
    reducedMotion.value = true;
    startOver();
  });
  afterEach(() => {
    reducedMotion.value = false;
    startOver();
  });

  describe('landing', () => {
    it('has one h1, the drop zone, a real file input, the demo button and the privacy link', () => {
      render(<App />);
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Zombie Subscriptions');
      expect(screen.getByText('Or drop your own statement here')).toBeTruthy();
      expect(screen.getByText(/CSV, Excel or PDF/)).toBeTruthy();
      expect(screen.queryByText('or use your own statement')).toBeNull();
      const input = screen.getByLabelText<HTMLInputElement>('Choose a file');
      expect(input.type).toBe('file');
      expect(input.getAttribute('accept')).toContain('.csv');
      for (const ext of ['.txt', '.pdf', '.xlsx', '.xlsm']) expect(input.getAttribute('accept')).toContain(ext);
      expect(screen.getByRole('button', { name: 'Try the haunted demo statement' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Nothing leaves your browser' })).toBeTruthy();
    });

    it('the privacy link opens a dialog that names connect-src and the DevTools check', () => {
      render(<App />);
      fireEvent.click(screen.getByRole('button', { name: 'Nothing leaves your browser' }));
      const dialog = screen.getByRole('dialog', { name: 'Nothing leaves your browser' });
      expect(dialog.textContent).toContain("connect-src 'none'");
      expect(dialog.textContent).toContain('DevTools');
      expect(dialog.textContent).toContain('Network');
      fireEvent.keyDown(dialog, { key: 'Escape' });
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('rejects a file that is not a statement format with a clear message', async () => {
      render(<App />);
      const input = screen.getByLabelText('Choose a file');
      fireEvent.change(input, { target: { files: [new File(['x'], 'statement.docx', { type: 'application/octet-stream' })] } });
      const alert = await screen.findByRole('alert');
      expect(alert.textContent).toContain('CSV, Excel (.xlsx) or PDF');
      expect(phase.value).toBe('landing');
    });

    it('rejects several files at once', async () => {
      render(<App />);
      const files = [new File(['a'], 'a.csv'), new File(['b'], 'b.csv')];
      fireEvent.change(screen.getByLabelText('Choose a file'), { target: { files } });
      expect((await screen.findByRole('alert')).textContent).toContain('one statement at a time');
    });
  });

  describe('demo hunt', () => {
    async function startDemo(): Promise<void> {
      render(<App />);
      fireEvent.click(screen.getByRole('button', { name: 'Try the haunted demo statement' }));
      await screen.findByRole('heading', { name: 'The graveyard' });
    }

    it('the walk gives way to the graveyard with a grave per recurring charge', async () => {
      await startDemo();
      const graves = Array.from(document.querySelectorAll('.grave'));
      expect(graves.length).toBeGreaterThanOrEqual(5);
      expect(screen.getByTestId('saved-counter').textContent).toBe('Saved per year: Nothing yet');
    });

    it('a tombstone shows the name, amount per period, annual cost and a badge per type', async () => {
      await startDemo();
      const haunt = screen.getByRole('button', { name: /^Haunt & Stream / });
      expect(within(haunt).getByText('Haunt & Stream')).toBeTruthy();
      // Calm card: the monthly price lives in the dossier, the billing day only on Doppelganger twins.
      expect(within(haunt).queryByText('$9.99 / month')).toBeNull();
      expect(within(haunt).queryByText(/billed on/)).toBeNull();
      expect(within(haunt).getByText('eats $119.88 / year')).toBeTruthy();
      expect(within(haunt).getByText('Vampire')).toBeTruthy();
    });

    it('a charge with no data type is dormant', async () => {
      await startDemo();
      const crypt = screen.getByRole('button', { name: /^Crypt Fitness / });
      expect(within(crypt).getByText('Dormant')).toBeTruthy();
    });

    it('Ghost and Doppelganger badges show for the demo ghost and the twin Grimbyte series', async () => {
      await startDemo();
      expect(screen.getAllByText('Ghost').length).toBeGreaterThanOrEqual(1);
      expect(screen.getAllByText('Doppelganger').length).toBeGreaterThanOrEqual(2);
    });

    it('demo → dossier → No → Kill → "I cancelled it" raises the counter', async () => {
      await startDemo();
      fireEvent.click(screen.getByRole('button', { name: /^Haunt & Stream / }));
      fireEvent.click(screen.getByRole('button', { name: /^No/ }));
      fireEvent.click(screen.getByRole('button', { name: /^Kill it with the wooden stake/ }));
      fireEvent.click(screen.getByRole('button', { name: 'I cancelled it' }));
      expect(counter()).toBe('Saved per year: $119.88');
      fireEvent.click(screen.getByRole('button', { name: 'Back to the graveyard' }));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      expect(screen.getByRole('heading', { name: 'Laid to rest' })).toBeTruthy();
      await waitFor(() =>
        expect(document.activeElement).toBe(document.querySelector('[id^="grave-"].grave--killed')),
      );
    });

    it('taming moves the grave to the Tamed pen and does not raise the counter', async () => {
      await startDemo();
      fireEvent.click(screen.getByRole('button', { name: /^Crypt Fitness / }));
      fireEvent.click(screen.getByRole('button', { name: /^Yes/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      const pen = screen.getByRole('region', { name: 'Tamed' });
      expect(within(pen).getByRole('button', { name: /^Crypt Fitness / })).toBeTruthy();
      expect(counter()).toBe('Saved per year: Nothing yet');
    });

    it('the HUD offers undo for the last kill, and the counter drops back', async () => {
      await startDemo();
      fireEvent.click(screen.getByRole('button', { name: /^Crypt Fitness / }));
      fireEvent.click(screen.getByRole('button', { name: /^No/ }));
      fireEvent.click(screen.getByRole('button', { name: /^Kill it with silver/ }));
      fireEvent.click(screen.getByRole('button', { name: 'I cancelled it' }));
      fireEvent.click(screen.getByRole('button', { name: 'Back to the graveyard' }));
      expect(counter()).toBe('Saved per year: $540.00');
      fireEvent.click(screen.getByRole('button', { name: 'Undo kill of Crypt Fitness' }));
      expect(counter()).toBe('Saved per year: Nothing yet');
    });

    it('the end-of-hunt report summarises kills, savings, tamed count and trophies', async () => {
      await startDemo();
      fireEvent.click(screen.getByRole('button', { name: /^Crypt Fitness / }));
      fireEvent.click(screen.getByRole('button', { name: /^No/ }));
      fireEvent.click(screen.getByRole('button', { name: /^Kill it with silver/ }));
      fireEvent.click(screen.getByRole('button', { name: 'I cancelled it' }));
      fireEvent.click(screen.getByRole('button', { name: 'Back to the graveyard' }));
      fireEvent.click(screen.getByRole('button', { name: /^Wraith Reads / }));
      fireEvent.click(screen.getByRole('button', { name: /^Yes/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));

      fireEvent.click(screen.getByRole('button', { name: 'End the hunt' }));
      await screen.findByRole('heading', { name: 'End of the hunt' });
      expect(screen.getByTestId('report-killed').textContent).toBe('1');
      expect(screen.getByTestId('report-saved').textContent).toBe('$540.00');
      expect(screen.getByTestId('report-tamed').textContent).toBe('1');
      expect(screen.getByRole('heading', { name: 'Trophies' })).toBeTruthy();
      // The trophy wall: a small tombstone per kill with its epitaph.
      expect(screen.getByText('Crypt Fitness', { selector: '.trophy-stone__name' })).toBeTruthy();
      expect(screen.getByText(/^fed on \$540\.00 a year, silvered [A-Z][a-z]{2} \d{1,2}$/)).toBeTruthy();
    });

    it('Start over forgets the hunt and returns to the landing screen', async () => {
      await startDemo();
      fireEvent.click(screen.getByRole('button', { name: 'Start over' }));
      expect(phase.value).toBe('landing');
      expect(screen.getByRole('button', { name: 'Try the haunted demo statement' })).toBeTruthy();
    });
  });

  describe('empty and partial results', () => {
    it('shows an empty state when nothing recurs', async () => {
      beginSession('Date,Description,Amount\n2026-01-15,ONE OFF,-5.00\n');
      render(<App />);
      await screen.findByRole('heading', { name: 'The graveyard' });
      expect(screen.getByRole('heading', { name: 'No recurring charges found' })).toBeTruthy();
      expect(screen.getByText('Nothing is feeding on your card.')).toBeTruthy();
      expect(screen.getAllByRole('button', { name: 'Add a trap' })).toHaveLength(1);
      expect(screen.queryByTestId('graveyard-summary')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Try the demo' }));
      expect(phase.value).not.toBe('landing');
      await screen.findByRole('heading', { name: 'The graveyard' });
      await waitFor(() => expect(screen.queryByRole('heading', { name: 'No recurring charges found' })).toBeNull());
      fireEvent.click(screen.getByRole('button', { name: 'Start over' }));
      beginSession('Date,Description,Amount\n2026-01-15,ONE OFF,-5.00\n');
      await screen.findByRole('heading', { name: 'No recurring charges found' });
      expect(screen.getByRole('button', { name: 'Hunt another statement' })).toBeTruthy();
      expect(Array.from(document.querySelectorAll('.grave'))).toHaveLength(0);
    });

    it('shows "N rows skipped" with an expandable list of line numbers and reasons', async () => {
      beginSession(
        'Date,Description,Amount\n2026-01-15,VEXA PLAY,-12.99\n2026-02-15,VEXA PLAY,-12.99\nnot-a-date,VEXA PLAY,-12.99\nbad,x,y\n',
      );
      render(<App />);
      const toggle = await screen.findByRole('button', { name: '2 rows skipped' });
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      const list = document.getElementById(toggle.getAttribute('aria-controls') ?? '') as HTMLElement;
      expect(list.hidden).toBe(true);
      fireEvent.click(toggle);
      expect(list.hidden).toBe(false);
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(screen.getByText(/^Line 4:/).textContent).toMatch(/date/i);
      expect(screen.getByText(/^Line 5:/)).toBeTruthy();
    });

    it('does not show the skipped-rows control for a clean statement', async () => {
      beginSession('Date,Description,Amount\n2026-01-15,VEXA PLAY,-12.99\n2026-02-15,VEXA PLAY,-12.99\n');
      render(<App />);
      await screen.findByRole('heading', { name: 'The graveyard' });
      expect(screen.queryByRole('button', { name: /rows? skipped/ })).toBeNull();
    });
  });
});