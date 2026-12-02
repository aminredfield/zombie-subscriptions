import { a11y, type ArtProps } from './svg.js';

/**
 * The lantern hound. The lantern glow carries the `lantern-glow` class so
 * animations.css can flicker it; with reduced motion it simply stays lit.
 */
export interface HoundArtProps extends ArtProps {
  /** Position when the hound is nested inside another SVG scene. */
  x?: number;
  y?: number;
}

export function HoundArt({ size = 112, title, class: className, x, y }: HoundArtProps) {
  return (
    <svg
      class={className}
      x={x}
      y={y}
      width={size}
      height={Math.round(size * (80 / 112))}
      viewBox="0 0 112 80"
      xmlns="http://www.w3.org/2000/svg"
      {...a11y(title)}
    >
      <path d="M17 36 Q4 26 8 12" stroke="#6a5a4a" stroke-width="7" stroke-linecap="round" fill="none" />
      <ellipse cx="48" cy="42" rx="33" ry="16" fill="#6a5a4a" />
      <rect x="22" y="52" width="8" height="22" rx="3.5" fill="#54463a" />
      <rect x="34" y="54" width="8" height="20" rx="3.5" fill="#6a5a4a" />
      <rect x="58" y="54" width="8" height="20" rx="3.5" fill="#6a5a4a" />
      <rect x="70" y="52" width="8" height="22" rx="3.5" fill="#54463a" />
      <circle cx="85" cy="30" r="14" fill="#7a6857" />
      <ellipse cx="98" cy="35" rx="10" ry="6.5" fill="#7a6857" />
      <circle cx="105" cy="34" r="2.6" fill="#0b0d14" />
      <path d="M77 20 Q68 36 80 40 Z" fill="#4a3d32" />
      <circle cx="88" cy="27" r="2.2" fill="#0b0d14" />
      <path d="M99 40 V50" stroke="#d4af37" stroke-width="1.8" stroke-linecap="round" />
      <g class="lantern-glow anim-flicker">
        <circle cx="99" cy="58" r="20" fill="#ffd24a" opacity="0.14" />
        <circle cx="99" cy="58" r="12" fill="#ffd24a" opacity="0.28" />
      </g>
      <rect x="92" y="50" width="14" height="17" rx="2.5" fill="#2b2f3f" stroke="#d4af37" stroke-width="1.8" />
      <path d="M99 54 Q104 59 99 65 Q94 59 99 54 Z" fill="#ffd24a" />
    </svg>
  );
}
