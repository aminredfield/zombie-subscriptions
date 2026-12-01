import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { beginSession } from '../../monsters/parseSession.js';
import { GraveArt } from '../art/GraveArt.js';
import { HoundArt } from '../art/HoundArt.js';
import { privacyOpen } from '../uiState.js';
import { MESSAGES, readStatementFile } from './fileIntake.js';
import { loadDemoStatement } from './demo.js';
import './Landing.css';

export function Landing() {
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  async function takeFiles(files: readonly File[]): Promise<void> {
    setError('');
    const file = files[0];
    if (!file) return;
    if (files.length > 1) {
      setError(MESSAGES.several);
      return;
    }
    setBusy(true);
    const result = await readStatementFile(file);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    beginSession(result.text);
  }

  function onPick(event: JSX.TargetedEvent<HTMLInputElement, Event>): void {
    const input = event.currentTarget;
    const files = input.files ? Array.from(input.files) : [];
    input.value = ''; // lets the same file be chosen again
    void takeFiles(files);
  }

  function onDrop(event: JSX.TargetedDragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setDragging(false);
    void takeFiles(event.dataTransfer ? Array.from(event.dataTransfer.files) : []);
  }

  function onDragOver(event: JSX.TargetedDragEvent<HTMLDivElement>): void {
    event.preventDefault();
    setDragging(true);
  }

  return (
    <section class="landing" aria-labelledby="landing-lead">
      <p id="landing-lead" class="landing__lead">
        Drop in a card statement and hunt the charges that keep coming back.
      </p>

      <div class="landing__hero" aria-hidden="true">
        <GraveArt size={40} />
        <HoundArt size={120} />
        <GraveArt size={40} />
      </div>

      <button
        type="button"
        class="btn btn--primary btn--large landing__demo"
        onClick={() => beginSession(loadDemoStatement())}
      >
        Try the haunted demo statement
      </button>

      <p class="landing__or muted">or use your own statement</p>

      <div
        class={`dropzone${dragging ? ' dropzone--over' : ''}`}
        onDragOver={onDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <p class="dropzone__title">Drop your statement here</p>
        <p id="drop-hint" class="muted">
          CSV or TXT, up to 5 MB.
        </p>
        <label class="btn dropzone__pick">
          <span>{busy ? 'Reading…' : 'Choose a file'}</span>
          <input
            class="sr-only"
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            aria-describedby="drop-hint"
            onChange={onPick}
          />
        </label>
      </div>

      {error && (
        <p class="landing__error" role="alert">
          {error}
        </p>
      )}

      <p class="landing__privacy">
        <button type="button" class="link-button" onClick={() => (privacyOpen.value = true)}>
          Nothing leaves your browser
        </button>
        . Your statement is read in this tab and never stored.
      </p>
    </section>
  );
}
