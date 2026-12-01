import { Modal } from '../common/Modal.js';
import { privacyOpen } from '../uiState.js';

/** Short explanation of connect-src 'none' and how to check it in DevTools. */
export function PrivacyDialog() {
  const close = (): void => {
    privacyOpen.value = false;
  };
  return (
    <Modal labelledBy="privacy-title" onClose={close} size="md">
      <div class="stack">
        <h2 id="privacy-title">Nothing leaves your browser</h2>
        <p>
          This page reads your statement inside this tab. It is never uploaded, and nothing is kept
          after you close or reload the tab.
        </p>

        <h3>How the browser enforces it</h3>
        <p>
          The page ships with a Content-Security-Policy that includes <code>connect-src 'none'</code>.
          It tells your browser to block every network request the page's own code tries to make once
          it has loaded. The page also uses no analytics, no external fonts and no CDNs.
        </p>

        <h3>Check it yourself</h3>
        <ol class="steps">
          <li>
            Open DevTools (F12, or Cmd+Option+I on a Mac) and choose the <strong>Network</strong> tab.
          </li>
          <li>Load the demo or a statement. No new requests appear after the page has loaded.</li>
          <li>
            In the <strong>Elements</strong> tab, open <code>&lt;head&gt;</code> and find the meta tag
            with <code>http-equiv="Content-Security-Policy"</code>.
          </li>
          <li>
            In the <strong>Application</strong> tab, Local Storage, Session Storage and IndexedDB stay
            empty.
          </li>
        </ol>

        <button type="button" class="btn btn--primary" onClick={close}>
          Close
        </button>
      </div>
    </Modal>
  );
}
