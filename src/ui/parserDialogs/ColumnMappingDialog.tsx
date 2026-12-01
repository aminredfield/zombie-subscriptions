import { useId, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { ColumnMap, ColumnRole, NeedsColumnMapping } from '../../parser/types.js';
import { Modal } from '../common/Modal.js';
import { ROLE_OPTIONS, buildColumnMap, initialSelection } from './columnMapping.js';
import './ParserDialogs.css';

export interface ColumnMappingDialogProps {
  question: NeedsColumnMapping;
  onSubmit: (map: ColumnMap) => void;
  onCancel: () => void;
}

/** One role select per header cell, prefilled from the parser's hints. Nothing is guessed. */
export function ColumnMappingDialog({ question, onSubmit, onCancel }: ColumnMappingDialogProps) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const errorId = `${uid}-errors`;
  const [selection, setSelection] = useState<(ColumnRole | null)[]>(() => initialSelection(question.hints));
  const [errors, setErrors] = useState<string[]>([]);
  const [invalid, setInvalid] = useState<number[]>([]);

  if (question.headerCells.length === 0) {
    return (
      <Modal labelledBy={titleId} onClose={onCancel} size="sm">
        <div class="stack">
          <h2 id={titleId}>We couldn't find the column names</h2>
          <p>
            This file has no row that looks like a header, so we can't tell which column is which. Try
            exporting the statement again as CSV with column names in the first row.
          </p>
          <button type="button" class="btn btn--primary" onClick={onCancel}>
            Back
          </button>
        </div>
      </Modal>
    );
  }

  function choose(index: number, value: string): void {
    setSelection((prev) => prev.map((role, i) => (i === index ? ((value || null) as ColumnRole | null) : role)));
  }

  function submit(event: JSX.TargetedEvent<HTMLFormElement, Event>): void {
    event.preventDefault();
    const result = buildColumnMap(selection);
    setErrors(result.errors);
    setInvalid(result.invalid);
    if (result.map) onSubmit(result.map);
  }

  return (
    <Modal labelledBy={titleId} describedBy={`${uid}-intro`} onClose={onCancel} size="md">
      <form class="stack" onSubmit={submit} noValidate>
        <h2 id={titleId}>Which column is which?</h2>
        <p id={`${uid}-intro`}>
          We couldn't recognise every column, and we won't guess. Say what each column holds. Date,
          Description and an amount column are required.
        </p>

        <ul class="mapping">
          {question.headerCells.map((cell, index) => {
            const selectId = `${uid}-col-${index}`;
            const isInvalid = invalid.includes(index);
            return (
              <li key={index} class="mapping__row">
                <label for={selectId}>
                  Column {index + 1}: <strong>{cell.trim() === '' ? '(no name)' : cell}</strong>
                </label>
                <select
                  id={selectId}
                  class="field"
                  value={selection[index] ?? ''}
                  aria-invalid={isInvalid ? 'true' : undefined}
                  aria-describedby={isInvalid ? errorId : undefined}
                  onChange={(e) => choose(index, e.currentTarget.value)}
                >
                  <option value="">Not used</option>
                  {ROLE_OPTIONS.map((o) => (
                    <option key={o.role} value={o.role}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </li>
            );
          })}
        </ul>

        <div id={errorId} role="alert" class="form-errors">
          {errors.length > 0 && (
            <ul>
              {errors.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          )}
        </div>

        <div class="dialog-actions">
          <button type="submit" class="btn btn--primary">
            Use these columns
          </button>
          <button type="button" class="btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
