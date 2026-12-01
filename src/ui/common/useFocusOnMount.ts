import { useEffect, useRef } from 'preact/hooks';
import type { RefObject } from 'preact';

/**
 * Focus an element when its screen or view appears, so screen reader users
 * hear the change. The element needs tabIndex={-1}.
 */
export function useFocusOnMount<T extends HTMLElement>(): RefObject<T> {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}
