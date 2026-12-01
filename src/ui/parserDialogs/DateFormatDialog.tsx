import { useId, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { DateFormat, NeedsDateFormatChoice } from '../../parser/types.js';
import { Modal } from '../common/Modal.js';
import './ParserDialogs.css';

type Choice = Extract<DateFormat, 'DD/MM/YYYY' | 'MM/DD/YYYY'>;

export interface DateFormatDialogProps {
  question: NeedsDateFormatChoice;
  onSubmit: (format: Choice) => void;
  onCancel: () => void;
}

/** Shows the example date read both ways. The user must choose; there is no default. */
export function DateFormatDialog({ question, onSubmit, onCancel }: DateFormatDialogProps) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const errorId = `${uid}-error`;
  const [choice, setChoice] = useState<Choice | null>(null);
  const [error, setError] = useState('');

  function submit(event: JSX.TargetedEvent<HTMLFormElement, Event>): void {
    event.preventDefault();
    if (!choice) {
      setError('Choose how to read the dates.');
      return;
    }
    onSubmit(choice);
  }

  return (
    <Modal labelledBy={titleId} describedBy={`${uid}-intro`} onClose={onCancel} size="sm">
      <form class="stack" onSubmit={submit} noValidate>
        <h2 id={titleId}>Is that day first or month first?</h2>
        <p id={`${uid}-intro`}>
          Every date in this file could be read two ways, and we won't guess. Your file has{' '}
          <code>{question.exampleRaw}</code>. Which one is right?
        </p>

        <fieldset class="choices" aria-describedby={error ? errorId : undefined}>
          <legend class="sr-only">Date format</legend>
          <label class="choice">
            <input
              type="radio"
              name={`${uid}-format`}
              value="DD/MM/YYYY"
              checked={choice === 'DD/MM/YYYY'}
              onChange={() => setChoice('DD/MM/YYYY')}
            />
            <span>
              <strong>{question.exampleAsDayFirst}</strong>
              <span class="muted"> (day first)</span>
            </span>
          </label>
          <label class="choice">
            <input
              type="radio"
              name={`${uid}-format`}
              value="MM/DD/YYYY"
              checked={choice === 'MM/DD/YYYY'}
              onChange={() => setChoice('MM/DD/YYYY')}
            />
            <span>
              <strong>{question.exampleAsMonthFirst}</strong>
              <span class="muted"> (month first)</span>
            </span>
          </label>
        </fieldset>

        <div id={errorId} role="alert" class="form-errors">
          {error && <p>{error}</p>}
        </div>

        <div class="dialog-actions">
          <button type="submit" class="btn btn--primary">
            Continue
          </button>
          <button type="button" class="btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
