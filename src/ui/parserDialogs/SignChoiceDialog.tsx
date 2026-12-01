import { useId } from 'preact/hooks';
import type { AmountSign, NeedsSignChoice } from '../../parser/types.js';
import { Modal } from '../common/Modal.js';
import './ParserDialogs.css';

export interface SignChoiceDialogProps {
  question: NeedsSignChoice;
  onSubmit: (sign: AmountSign) => void;
  onCancel: () => void;
}

/** Every amount is positive and there is no direction column: ask, never guess. */
export function SignChoiceDialog({ question, onSubmit, onCancel }: SignChoiceDialogProps) {
  const uid = useId();
  const titleId = `${uid}-title`;
  return (
    <Modal labelledBy={titleId} describedBy={`${uid}-intro`} onClose={onCancel} size="sm">
      <div class="stack">
        <h2 id={titleId}>Are these amounts money spent?</h2>
        <p id={`${uid}-intro`}>
          Every amount in this file is positive and there is no column that says which way the money
          went. Here is the first row:
        </p>
        <pre class="example">
          <code>{question.exampleRow}</code>
        </pre>
        <div class="dialog-actions">
          <button type="button" class="btn btn--primary" onClick={() => onSubmit('negate')}>
            Yes, this is money spent
          </button>
          <button type="button" class="btn" onClick={() => onSubmit('keep')}>
            No, this is money coming in
          </button>
          <button type="button" class="btn" onClick={onCancel}>
            Cancel
          </button>
        </div>
        <p class="muted">
          If you choose "money coming in", there is nothing to hunt: only charges you paid can be
          recurring subscriptions.
        </p>
      </div>
    </Modal>
  );
}
