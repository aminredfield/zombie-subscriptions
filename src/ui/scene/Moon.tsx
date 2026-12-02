import './Moon.css';

/**
 * The moon with a soft glow. It sits in the page header (not in the fixed sky)
 * so it scrolls away with the page and never ends up behind text; on narrow
 * screens it moves above the title. Decorative.
 */
export function Moon() {
  return (
    <svg class="site-moon" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="moon-glow">
          <stop offset="0.35" stop-color="#f4efd9" stop-opacity="0.35" />
          <stop offset="1" stop-color="#f4efd9" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="60" r="60" fill="url(#moon-glow)" />
      <circle class="site-moon__disc" cx="60" cy="60" r="22" fill="#f4efd9" />
      <circle cx="52" cy="54" r="4" fill="#ddd6bb" />
      <circle cx="67" cy="66" r="3" fill="#ddd6bb" />
      <circle cx="64" cy="50" r="2" fill="#ddd6bb" />
    </svg>
  );
}
