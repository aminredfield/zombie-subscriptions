import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/preact';
import { ColumnMappingDialog } from './ColumnMappingDialog.js';
import { DateFormatDialog } from './DateFormatDialog.js';
import { SignChoiceDialog } from './SignChoiceDialog.js';
import { ParserQuestion } from './ParserQuestion.js';
import { beginSession, phase, question, resetSession } from '../../monsters/parseSession.js';
import type { NeedsColumnMapping, NeedsDateFormatChoice, NeedsSignChoice } from '../../parser/types.js';

const noop = (): void => undefined;

describe('ColumnMappingDialog', () => {
  const question: NeedsColumnMapping = {
    kind: 'NeedsColumnMapping',
    headerCells: ['Booked', 'Payee', 'Money'],
    hints: ['date', 'description', null],
  };

  function selectFor(name: RegExp): HTMLSelectElement {
    return screen.getByLabelText<HTMLSelectElement>(name);
  }

  it('is a labelled dialog with one select per header cell', () => {
    render(<ColumnMappingDialog question={question} onSubmit={noop} onCancel={noop} />);
    expect(screen.getByRole('dialog', { name: 'Which column is which?' })).toBeTruthy();
    expect(screen.getAllByRole('combobox')).toHaveLength(3);
  });

  it('prefills each select from the hints', () => {
    render(<ColumnMappingDialog question={question} onSubmit={noop} onCancel={noop} />);
    expect(selectFor(/Column 1/).value).toBe('date');
    expect(selectFor(/Column 2/).value).toBe('description');
    expect(selectFor(/Column 3/).value).toBe('');
  });

  it('shows required-role errors and does not submit', () => {
    const onSubmit = vi.fn();
    render(<ColumnMappingDialog question={question} onSubmit={onSubmit} onCancel={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Use these columns' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('Choose an Amount column');
  });

  it('submits the map once a valid selection is made', () => {
    const onSubmit = vi.fn();
    render(<ColumnMappingDialog question={question} onSubmit={onSubmit} onCancel={noop} />);
    fireEvent.change(selectFor(/Column 3/), { target: { value: 'amount' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use these columns' }));
    expect(onSubmit).toHaveBeenCalledWith({ date: 0, description: 1, amount: 2 });
  });

  it('flags a role chosen twice with aria-invalid on both selects', () => {
    const onSubmit = vi.fn();
    render(<ColumnMappingDialog question={question} onSubmit={onSubmit} onCancel={noop} />);
    fireEvent.change(selectFor(/Column 3/), { target: { value: 'date' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use these columns' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(selectFor(/Column 1/).getAttribute('aria-invalid')).toBe('true');
    expect(selectFor(/Column 3/).getAttribute('aria-invalid')).toBe('true');
    expect(selectFor(/Column 2/).getAttribute('aria-invalid')).toBeNull();
  });

  it('Cancel and Esc both cancel', () => {
    const onCancel = vi.fn();
    render(<ColumnMappingDialog question={question} onSubmit={noop} onCancel={onCancel} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it('explains when the file has no header row', () => {
    const onCancel = vi.fn();
    render(
      <ColumnMappingDialog
        question={{ kind: 'NeedsColumnMapping', headerCells: [], hints: [] }}
        onSubmit={noop}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByRole('dialog', { name: "We couldn't find the column names" })).toBeTruthy();
    expect(screen.queryAllByRole('combobox')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onCancel).toHaveBeenCalled();
  });
});

describe('DateFormatDialog', () => {
  const question: NeedsDateFormatChoice = {
    kind: 'NeedsDateFormatChoice',
    exampleRaw: '01/09/2026',
    exampleAsDayFirst: '1 September 2026',
    exampleAsMonthFirst: '9 January 2026',
  };

  it('shows the example read both ways, with nothing chosen', () => {
    render(<DateFormatDialog question={question} onSubmit={noop} onCancel={noop} />);
    expect(screen.getByText('01/09/2026')).toBeTruthy();
    const radios = screen.getAllByRole<HTMLInputElement>('radio');
    expect(radios).toHaveLength(2);
    expect(radios.every((r) => !r.checked)).toBe(true);
    expect(screen.getByText('1 September 2026')).toBeTruthy();
    expect(screen.getByText('9 January 2026')).toBeTruthy();
  });

  it('will not continue without an answer', () => {
    const onSubmit = vi.fn();
    render(<DateFormatDialog question={question} onSubmit={onSubmit} onCancel={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toContain('Choose how to read the dates');
  });

  it('submits day first', () => {
    const onSubmit = vi.fn();
    render(<DateFormatDialog question={question} onSubmit={onSubmit} onCancel={noop} />);
    fireEvent.click(screen.getByRole('radio', { name: /1 September 2026/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onSubmit).toHaveBeenCalledWith('DD/MM/YYYY');
  });

  it('submits month first', () => {
    const onSubmit = vi.fn();
    render(<DateFormatDialog question={question} onSubmit={onSubmit} onCancel={noop} />);
    fireEvent.click(screen.getByRole('radio', { name: /9 January 2026/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onSubmit).toHaveBeenCalledWith('MM/DD/YYYY');
  });
});

describe('SignChoiceDialog', () => {
  const question: NeedsSignChoice = { kind: 'NeedsSignChoice', exampleRow: '2026-01-15,VEXA PLAY,12.99' };

  it('shows the example row and asks the question', () => {
    render(<SignChoiceDialog question={question} onSubmit={noop} onCancel={noop} />);
    expect(screen.getByRole('dialog', { name: 'Are these amounts money spent?' })).toBeTruthy();
    expect(screen.getByText('2026-01-15,VEXA PLAY,12.99')).toBeTruthy();
  });

  it('Yes means negate, No means keep', () => {
    const onSubmit = vi.fn();
    render(<SignChoiceDialog question={question} onSubmit={onSubmit} onCancel={noop} />);
    fireEvent.click(screen.getByRole('button', { name: 'Yes, this is money spent' }));
    fireEvent.click(screen.getByRole('button', { name: 'No, this is money coming in' }));
    expect(onSubmit.mock.calls).toEqual([['negate'], ['keep']]);
  });
});

describe('ParserQuestion wired to the session', () => {
  beforeEach(() => {
    resetSession();
  });

  it('asks the column question, then re-runs the parse with the answer', async () => {
    beginSession('Foo,Bar,Baz\n2026-01-15,VEXA PLAY,-12.99\n2026-02-15,VEXA PLAY,-12.99\n');
    render(<ParserQuestion />);
    expect(screen.getByRole('dialog', { name: 'Which column is which?' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Column 1/), { target: { value: 'date' } });
    fireEvent.change(screen.getByLabelText(/Column 2/), { target: { value: 'description' } });
    fireEvent.change(screen.getByLabelText(/Column 3/), { target: { value: 'amount' } });
    fireEvent.click(screen.getByRole('button', { name: 'Use these columns' }));

    await waitFor(() => expect(phase.value).toBe('parsing'));
    expect(question.value).toBeNull();
  });

  it('asks the date question, then the sign question, accumulating answers', async () => {
    beginSession('Date,Description,Amount\n01/09/2026,VEXA PLAY,12.99\n03/07/2026,VEXA PLAY,12.99\n');
    render(<ParserQuestion />);
    expect(screen.getByRole('dialog', { name: 'Is that day first or month first?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /1 September 2026/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

    expect(await screen.findByRole('dialog', { name: 'Are these amounts money spent?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Yes, this is money spent' }));
    await waitFor(() => expect(phase.value).toBe('parsing'));
  });

  it('Cancel forgets the statement and returns to the landing screen', async () => {
    beginSession('Foo,Bar,Baz\n2026-01-15,VEXA PLAY,-12.99\n');
    render(<ParserQuestion />);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(phase.value).toBe('landing'));
    expect(question.value).toBeNull();
  });
});
