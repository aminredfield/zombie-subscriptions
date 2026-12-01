import { a11y, type ArtProps } from './svg.js';

/** A small gold cup for each monster laid to rest. 48×48 viewBox. */
export function TrophyArt({ size = 48, title, class: className }: ArtProps) {
  return (
    <svg
      class={className}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
      {...a11y(title)}
    >
      <path d="M12 6 H36 V20 A12 12 0 0 1 12 20 Z" fill="#d4af37" stroke="#8a6d12" stroke-width="2" stroke-linejoin="round" />
      <path d="M12 10 H6 Q6 20 14 22 M36 10 H42 Q42 20 34 22" stroke="#d4af37" stroke-width="3" fill="none" stroke-linecap="round" />
      <rect x="21" y="30" width="6" height="8" fill="#b8932a" />
      <rect x="14" y="38" width="20" height="5" rx="2" fill="#8a6d12" />
      <path d="M18 10 V20" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" opacity="0.6" />
    </svg>
  );
}
