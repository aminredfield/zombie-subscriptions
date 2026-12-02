import { useEffect, useRef, useState } from 'preact/hooks';
import { downloadText } from '../common/download.js';
import { COPY_UNAVAILABLE_MESSAGE, copyText } from './clipboard.js';

export interface LetterBlockProps {
  /** Unique within the page; used for ids. */
  id: string;
  title: string;
  intro: string;
  text: string;
  filename: string;
  /** Leave out the section and heading (the caller shows them). */
  bare?: boolean;
}

/** How long "Copied" stays on screen, in milliseconds. */
const COPIED_MS = 4000;

/**
 * A plain-text letter the user can read, copy or download. The text is in a
 * read-only textarea so it can be focused, scrolled and selected by keyboard.
 */
export function LetterBlock({ id, title, intro, text, filename, bare = false }: LetterBlockProps) {
  const [message, setMessage] = useState('');
  const timer = useRef<number | undefined>(undefined);

  useEffect(
    () => () => {
      if (timer.current !== undefined) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy(): Promise<void> {
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    const result = await copyText(text);
    if (result === 'copied') {
      setMessage('Copied');
      timer.current = window.setTimeout(() => setMessage(''), COPIED_MS);
    } else {
      setMessage(COPY_UNAVAILABLE_MESSAGE);
    }
  }

  const content = (
    <>
      <p class="muted">{intro}</p>
      <textarea class="field letter__text" readOnly rows={12} value={text} aria-labelledby={`${id}-title`} />
      <div class="dialog-actions">
        <button type="button" class="btn" onClick={() => void copy()}>
          Copy {title.toLowerCase()}
        </button>
        <button type="button" class="btn" onClick={() => downloadText(filename, text)}>
          Download {title.toLowerCase()} (.txt)
        </button>
      </div>
      <p class="letter__status" role="status">
        {message}
      </p>
    </>
  );
  // Bare: the surrounding kit step already shows the heading (with id `${id}-title`).
  if (bare) return <div class="letter stack">{content}</div>;
  return (
    <section class="letter stack" aria-labelledby={`${id}-title`}>
      <h4 id={`${id}-title`}>{title}</h4>
      {content}
    </section>
  );
}
