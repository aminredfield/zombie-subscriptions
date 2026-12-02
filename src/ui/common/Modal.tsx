import { useEffect, useRef } from 'preact/hooks';
import type { ComponentChildren, JSX } from 'preact';
import './Modal.css';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export interface ModalProps {
  /** id of the element that titles the dialog. */
  labelledBy: string;
  describedBy?: string;
  onClose: () => void;
  children: ComponentChildren;
  /** Esc and a click outside close the dialog. Default true. */
  dismissible?: boolean;
  /** Where focus goes on close. Defaults to the element that was focused on open. */
  returnFocus?: () => HTMLElement | null;
  size?: 'sm' | 'md' | 'lg';
}

/** Open dialogs, oldest first. Only the last one answers Esc. */
const openModals: symbol[] = [];

/**
 * Accessible modal dialog: focus moves in, Tab cycles inside, Esc closes,
 * focus returns to the opener, the page behind does not scroll.
 */
export function Modal({
  labelledBy,
  describedBy,
  onClose,
  children,
  dismissible = true,
  returnFocus,
  size = 'md',
}: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const returnRef = useRef(returnFocus);
  const dismissibleRef = useRef(dismissible);
  closeRef.current = onClose;
  returnRef.current = returnFocus;
  dismissibleRef.current = dismissible;

  useEffect(() => {
    const dialog = dialogRef.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    document.body.classList.add('modal-open');

    const preferred = dialog?.querySelector<HTMLElement>('[data-autofocus]');
    (preferred ?? dialog)?.focus();

    // Keep focus inside even if something moves it out (a click on the page, a script).
    const onFocusIn = (event: FocusEvent): void => {
      if (!dialog || !(event.target instanceof Node) || dialog.contains(event.target)) return;
      (dialog.querySelector<HTMLElement>(FOCUSABLE) ?? dialog).focus();
    };
    document.addEventListener('focusin', onFocusIn);

    // Esc is heard on the whole document, not only inside the dialog: when the
    // focused control is removed (switching between the dossier and the Kill
    // view), focus sits on <body> until the new view focuses its heading, and an
    // Esc pressed in that gap must still close the dialog. Only the topmost
    // open dialog responds.
    const token = Symbol('modal');
    openModals.push(token);
    const onDocumentKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape' || openModals[openModals.length - 1] !== token) return;
      if (!dismissibleRef.current) return;
      event.stopPropagation();
      closeRef.current();
    };
    document.addEventListener('keydown', onDocumentKeyDown);

    return () => {
      document.removeEventListener('keydown', onDocumentKeyDown);
      openModals.splice(openModals.indexOf(token), 1);
      document.removeEventListener('focusin', onFocusIn);
      document.body.classList.remove('modal-open');
      // Wait a tick: the grave may have moved to another section and been re-created.
      window.setTimeout(() => {
        const target = returnRef.current?.() ?? opener;
        if (target?.isConnected) target.focus();
      }, 0);
    };
  }, []);

  function onKeyDown(event: JSX.TargetedKeyboardEvent<HTMLDivElement>): void {
    // Esc is handled on the document (see the effect above).
    if (event.key !== 'Tab') return;

    const dialog = dialogRef.current;
    if (!dialog) return;
    const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      event.preventDefault();
      dialog.focus();
      return;
    }
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function onBackdropMouseDown(event: JSX.TargetedMouseEvent<HTMLDivElement>): void {
    if (dismissible && event.target === event.currentTarget) closeRef.current();
  }

  return (
    <div class="modal-backdrop" onMouseDown={onBackdropMouseDown}>
      <div
        ref={dialogRef}
        class={`modal modal--${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onKeyDown={onKeyDown}
      >
        {children}
      </div>
    </div>
  );
}
