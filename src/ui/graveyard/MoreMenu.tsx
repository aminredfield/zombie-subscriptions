import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { JSX } from 'preact';
import './MoreMenu.css';

export interface MenuItem {
  label: string;
  onSelect: () => void;
}

/**
 * A small menu button (WAI-ARIA menu button pattern) for the phone HUD.
 * Enter, Space or ArrowDown open it and focus the first item; ArrowUp opens on
 * the last. Inside: ArrowUp/ArrowDown move (wrapping), Home/End jump, Escape
 * closes and returns focus to the button, Tab closes, a click outside closes.
 */
export function MoreMenu({ items, label = 'More' }: { items: readonly MenuItem[]; label?: string }) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [initial, setInitial] = useState<'first' | 'last'>('first');
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  const itemEls = (): HTMLButtonElement[] =>
    menuRef.current ? [...menuRef.current.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')] : [];

  function openMenu(at: 'first' | 'last'): void {
    setInitial(at);
    setOpen(true);
  }

  function close(returnFocus: boolean): void {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }

  // Focus the first (or last) item once the menu is in the DOM.
  useEffect(() => {
    if (!open) return;
    const els = itemEls();
    (initial === 'last' ? els[els.length - 1] : els[0])?.focus();
  }, [open, initial]);

  // A click anywhere outside closes the menu.
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent): void => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open]);

  function onButtonKeyDown(event: JSX.TargetedKeyboardEvent<HTMLButtonElement>): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      openMenu('first');
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      openMenu('last');
    }
  }

  function onMenuKeyDown(event: JSX.TargetedKeyboardEvent<HTMLUListElement>): void {
    const els = itemEls();
    const index = els.findIndex((el) => el === document.activeElement);
    const focusAt = (i: number): void => els[(i + els.length) % els.length]?.focus();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusAt(index + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusAt(index - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusAt(0);
        break;
      case 'End':
        event.preventDefault();
        focusAt(els.length - 1);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        close(true);
        break;
      case 'Tab':
        close(false);
        break;
      default:
        break;
    }
  }

  return (
    <div class="more">
      <button
        ref={buttonRef}
        type="button"
        class="btn more__button"
        id={`${uid}-button`}
        aria-haspopup="menu"
        aria-expanded={open ? 'true' : 'false'}
        aria-controls={`${uid}-menu`}
        onClick={() => (open ? close(false) : openMenu('first'))}
        onKeyDown={onButtonKeyDown}
      >
        {label}
      </button>
      {open && (
        <ul
          ref={menuRef}
          id={`${uid}-menu`}
          class="more__menu"
          role="menu"
          aria-labelledby={`${uid}-button`}
          onKeyDown={onMenuKeyDown}
        >
          {items.map((item) => (
            <li key={item.label} role="none">
              <button
                type="button"
                role="menuitem"
                tabIndex={-1}
                class="more__item"
                onClick={() => {
                  close(true);
                  item.onSelect();
                }}
              >
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
