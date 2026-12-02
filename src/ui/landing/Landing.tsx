import { useState } from 'preact/hooks';
import type { JSX } from 'preact';
import { beginImportOutcome, beginSession } from '../../monsters/parseSession.js';
import { HeroScene } from '../scene/HeroScene.js';
import { privacyOpen } from '../uiState.js';
import { ACCEPT, MESSAGES, readStatementFile } from './fileIntake.js';
import { loadDemoStatement } from './demo.js';
import './Landing.css';

/** A small padlock for the privacy pill. Decorative: the pill's text names it. */
function LockIcon() {
  return (
    <svg class="lock-pill__icon" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M5 8 V5.5 a4 4 0 0 1 8 0 V8" stroke="currentColor" stroke-width="2" fill="none" />
      <rect x="3" y="8" width="12" height="9" rx="2" fill="currentColor" />
      <circle cx="9" cy="12.5" r="1.5" fill="#0a0c13" />
    </svg>
  );
}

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
    if ('text' in result) beginSession(result.text);
    else beginImportOutcome(result.outcome);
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

      <div class="landing__hero">
        <HeroScene />
      </div>

      <button
        type="button"
        class="btn btn--primary btn--large landing__demo"
        onClick={() => beginSession(loadDemoStatement())}
      >
        Try the haunted demo statement
      </button>

      <div
        class={`dropzone${dragging ? ' dropzone--over' : ''}`}
        onDragOver={onDragOver}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <p class="dropzone__title">Or drop your own statement here</p>
        <p id="drop-hint" class="muted">
          CSV, Excel or PDF. It is read in this tab and never uploaded.
        </p>
        <label class="btn dropzone__pick">
          <span>{busy ? 'Reading…' : 'Choose a file'}</span>
          <input
            class="sr-only"
            type="file"
            accept={ACCEPT}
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
        <button type="button" class="lock-pill" onClick={() => (privacyOpen.value = true)}>
          <LockIcon />
          <span>Nothing leaves your browser</span>
        </button>
        <span>Your statement is read in this tab and never stored.</span>
      </p>
    </section>
  );
}
