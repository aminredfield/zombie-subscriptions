import { useId, useState } from 'preact/hooks';
import { skippedRows } from '../../monsters/parseSession.js';

/**
 * "N rows skipped" with an expandable list. Shows line numbers and reasons only,
 * never the content of a row.
 */
export function SkippedRows() {
  const rows = skippedRows.value;
  const [open, setOpen] = useState(false);
  const listId = useId();
  if (rows.length === 0) return null;

  return (
    <div class="skipped">
      <button
        type="button"
        class="link-button"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen(!open)}
      >
        {rows.length === 1 ? '1 row skipped' : `${rows.length} rows skipped`}
      </button>
      <ul id={listId} class="skipped__list" hidden={!open}>
        {rows.map((row) => (
          <li key={row.sourceLine}>
            Line {row.sourceLine}: {row.reason}
          </li>
        ))}
      </ul>
    </div>
  );
}
