import { useId, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { NeedsSheetChoice } from '../../import/types.js';
import { Modal } from '../common/Modal.js';
import './ParserDialogs.css';

export interface SheetChoiceDialogProps {
  question: NeedsSheetChoice;
  onSubmit: (sheet: string) => void;
  onCancel: () => void;
}

/** Two sheets look like statements: the user picks one. The first is preselected. */
export function SheetChoiceDialog({ question, onSubmit, onCancel }: SheetChoiceDialogProps) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const [choice, setChoice] = useState(question.sheets[0]?.name ?? '');

  function submit(event: JSX.TargetedEvent<HTMLFormElement, Event>): void {
    event.preventDefault();
    if (choice) onSubmit(choice);
  }

  return (
    <Modal labelledBy={titleId} describedBy={`${uid}-intro`} onClose={onCancel} size="sm">
      <form class="stack" onSubmit={submit}>
        <h2 id={titleId}>Which sheet has your transactions?</h2>
        <p id={`${uid}-intro`}>More than one sheet in this workbook looks like a statement.</p>
        <fieldset class="choices">
          <legend class="sr-only">Sheet</legend>
          {question.sheets.map((s) => (
            <label key={s.name} class="choice">
              <input
                type="radio"
                name={`${uid}-sheet`}
                value={s.name}
                checked={choice === s.name}
                onChange={() => setChoice(s.name)}
              />
              <span>
                <strong>{s.name}</strong>
                <span class="muted"> · {s.rows === 1 ? '1 row with a date' : `${s.rows} rows with a date`}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div class="dialog-actions">
          <button type="submit" class="btn btn--primary">
            Use this sheet
          </button>
          <button type="button" class="btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
