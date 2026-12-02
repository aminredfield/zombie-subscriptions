import { signal } from '@preact/signals';

/** The phone breakpoint. Keep in step with the 40rem media queries in the CSS. */
export const PHONE_QUERY = '(max-width: 40rem)';

function phoneQuery(): MediaQueryList | null {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(PHONE_QUERY);
}

const query = phoneQuery();

/** True on a phone-sized viewport. False where matchMedia is missing (tests). */
export const isPhone = signal<boolean>(query?.matches ?? false);
query?.addEventListener('change', (event) => {
  isPhone.value = event.matches;
});
