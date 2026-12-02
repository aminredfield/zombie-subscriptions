import { useId, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import type { TrapField } from '../../detection/trap.js';
import { parseSignupEmail } from '../../traps/parseSignupEmail.js';
import { addTrap } from '../../traps/trapStore.js';
import { sampleSignupEmail } from '../../traps/sampleEmail.js';
import {
  EMPTY_TRAP_FORM,
  applyGuess,
  submitTrapForm,
  type TrapFormErrors,
  type TrapFormValues,
} from '../../traps/trapForm.js';
import { Modal } from '../common/Modal.js';
import { trapDialogOpen } from '../uiState.js';
import './AddTrapDialog.css';
import '../parserDialogs/ParserDialogs.css';

const FIELD_ORDER: readonly TrapField[] = ['service', 'trialEndDate', 'price', 'currency'];

function close(): void {
  trapDialogOpen.value = false;
}

/**
 * Add a Trap by hand, or fill the form from a pasted signup email. The email is a
 * guess: it only pre-fills the form, and nothing is added until the user presses Add.
 */
export function AddTrapDialog() {
  const uid = useId();
  const [values, setValues] = useState<TrapFormValues>(EMPTY_TRAP_FORM);
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<TrapFormErrors>({});
  const [notice, setNotice] = useState('');

  const set = <K extends keyof TrapFormValues>(key: K, value: TrapFormValues[K]): void =>
    setValues((current) => ({ ...current, [key]: value }));

  function fillFromEmail(text: string = email): void {
    if (text.trim() === '') {
      setNotice('Paste the email text first.');
      return;
    }
    const guess = parseSignupEmail(text);
    const found = [guess.service, guess.trialEndDate, guess.price, guess.currency].filter((v) => v !== undefined);
    setValues((current) => applyGuess(current, guess));
    setErrors({});
    setNotice(
      found.length === 0
        ? 'We could not find anything in that email. Fill in the form by hand.'
        : 'We filled in what we could find. Check every field. Nothing is saved until you press Add.',
    );
  }

  /** Paste the SYNTHETIC sample email and fill the form through the same parser. */
  function pasteSampleEmail(): void {
    const sample = sampleSignupEmail(new Date());
    setEmail(sample);
    fillFromEmail(sample);
  }

  function submit(event: JSX.TargetedEvent<HTMLFormElement, Event>): void {
    event.preventDefault();
    const result = submitTrapForm(values);
    setErrors(result.errors);
    if (result.trap) {
      addTrap(result.trap);
      close();
      return;
    }
    const first = FIELD_ORDER.find((f) => result.errors[f] !== undefined);
    if (first) document.getElementById(`${uid}-${first}`)?.focus();
  }

  const titleId = `${uid}-title`;
  const fieldProps = (name: TrapField) => ({
    id: `${uid}-${name}`,
    'aria-invalid': errors[name] ? ('true' as const) : undefined,
    'aria-describedby': errors[name] ? `${uid}-${name}-error` : undefined,
  });
  const fieldError = (name: TrapField) =>
    errors[name] ? (
      <p id={`${uid}-${name}-error`} class="form-errors" role="alert">
        {errors[name]}
      </p>
    ) : null;

  return (
    <Modal labelledBy={titleId} onClose={close} size="md">
      <form class="stack trap-form" onSubmit={submit} noValidate>
        <h2 id={titleId}>Add a trap</h2>
        <p class="muted">A free trial about to turn into a paid plan. A statement can't show it, so you add it here.</p>
        <div class="trap-form__fields stack">
          <div class="mapping__row">
            <label for={`${uid}-service`}>Service name</label>
            <input
              {...fieldProps('service')}
              class="field"
              type="text"
              autocomplete="off"
              value={values.service}
              onInput={(e) => set('service', e.currentTarget.value)}
            />
            {fieldError('service')}
          </div>
          <div class="mapping__row">
            <label for={`${uid}-trialEndDate`}>Trial ends on</label>
            <input
              {...fieldProps('trialEndDate')}
              class="field"
              type="date"
              value={values.trialEndDate}
              onInput={(e) => set('trialEndDate', e.currentTarget.value)}
            />
            {fieldError('trialEndDate')}
          </div>
          <div class="trap-form__row">
            <div class="mapping__row">
              <label for={`${uid}-price`}>Price after the trial</label>
              <input
                {...fieldProps('price')}
                class="field"
                type="text"
                inputMode="decimal"
                autocomplete="off"
                placeholder="9.99"
                value={values.price}
                onInput={(e) => set('price', e.currentTarget.value)}
              />
              {fieldError('price')}
            </div>
            <div class="mapping__row">
              <label for={`${uid}-currency`}>Currency</label>
              <input
                {...fieldProps('currency')}
                class="field"
                type="text"
                maxLength={3}
                autocomplete="off"
                placeholder="USD"
                value={values.currency}
                onInput={(e) => set('currency', e.currentTarget.value)}
              />
              {fieldError('currency')}
            </div>
          </div>
          <fieldset class="segmented">
            <legend>Billed</legend>
            <label class="segmented__option">
              <input
                type="radio"
                name={`${uid}-interval`}
                checked={values.interval === 'monthly'}
                onChange={() => set('interval', 'monthly')}
              />
              <span>Monthly</span>
            </label>
            <label class="segmented__option">
              <input
                type="radio"
                name={`${uid}-interval`}
                checked={values.interval === 'yearly'}
                onChange={() => set('interval', 'yearly')}
              />
              <span>Yearly</span>
            </label>
          </fieldset>
        </div>
        <details class="trap-form__email">
          <summary>Have the signup email? Paste it to fill the form</summary>
          <div class="stack">
            <label for={`${uid}-email`}>Email text (optional)</label>
            <textarea
              id={`${uid}-email`}
              class="field trap-form__paste"
              rows={4}
              value={email}
              onInput={(e) => setEmail(e.currentTarget.value)}
            />
            <div class="trap-form__email-actions">
              <button type="button" class="btn" onClick={() => fillFromEmail()}>
                Fill the form from this email
              </button>
              <button type="button" class="btn" onClick={pasteSampleEmail}>
                Use a sample signup email
              </button>
            </div>
          </div>
        </details>
        <p class="muted trap-form__notice" role="status">
          {notice}
        </p>
        <div class="dialog-actions">
          <button type="submit" class="btn btn--primary">
            Add
          </button>
          <button type="button" class="btn" onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
