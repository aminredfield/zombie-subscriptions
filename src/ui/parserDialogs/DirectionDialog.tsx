import { useId, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { NeedsDirectionChoice } from '../../import/types.js';
import { Modal } from '../common/Modal.js';
import './ParserDialogs.css';

export interface DirectionDialogProps {
  question: NeedsDirectionChoice;
  onSubmit: (paidGroups: string[]) => void;
  onCancel: () => void;
}

/**
 * The amounts carry no sign and no column says which way the money went; only
 * the descriptions' leading words do. The user ticks the groups that are money
 * they paid. Payment words are preselected; everything unticked is money in.
 */
export function DirectionDialog({ question, onSubmit, onCancel }: DirectionDialogProps) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const [paid, setPaid] = useState<ReadonlySet<string>>(
    () => new Set(question.groups.filter((g) => g.preselected).map((g) => g.key)),
  );

  function toggle(key: string, on: boolean): void {
    const next = new Set(paid);
    if (on) next.add(key);
    else next.delete(key);
    setPaid(next);
  }

  function submit(event: JSX.TargetedEvent<HTMLFormElement, Event>): void {
    event.preventDefault();
    onSubmit(question.groups.filter((g) => paid.has(g.key)).map((g) => g.key));
  }

  return (
    <Modal labelledBy={titleId} describedBy={`${uid}-intro`} onClose={onCancel} size="sm">
      <form class="stack" onSubmit={submit}>
        <h2 id={titleId}>Which of these are money you paid?</h2>
        <p id={`${uid}-intro`}>
          The amounts in this statement have no plus or minus. Tick the kinds of rows that are money going out;
          the rest count as money coming in.
        </p>
        <fieldset class="choices">
          <legend class="sr-only">Money you paid</legend>
          {question.groups.map((g) => (
            <label key={g.key} class="choice">
              <input
                type="checkbox"
                name={`${uid}-paid`}
                value={g.key}
                checked={paid.has(g.key)}
                onChange={(e) => toggle(g.key, e.currentTarget.checked)}
              />
              <span>
                {g.key} <span class="muted">· {g.count}</span>
              </span>
            </label>
          ))}
        </fieldset>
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
