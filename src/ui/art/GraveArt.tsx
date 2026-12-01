import { a11y, type ArtProps } from './svg.js';

/** A plain headstone with a cross. 48×64 viewBox. */
export function GraveArt({ size = 48, title, class: className }: ArtProps) {
  return (
    <svg
      class={className}
      width={size}
      height={Math.round(size * (64 / 48))}
      viewBox="0 0 48 64"
      xmlns="http://www.w3.org/2000/svg"
      {...a11y(title)}
    >
      <path d="M6 60 V23 A18 18 0 0 1 42 23 V60 Z" fill="#2f3753" stroke="#6b7596" stroke-width="2" stroke-linejoin="round" />
      <path d="M24 26 V46 M16 33 H32" stroke="#9aa3b8" stroke-width="3" stroke-linecap="round" />
      <path d="M2 61 H46" stroke="#1b2133" stroke-width="4" stroke-linecap="round" />
    </svg>
  );
}

/** Freshly turned earth where a grave has not risen yet. */
export function MoundArt({ size = 64, class: className }: ArtProps) {
  return (
    <svg
      class={className}
      width={size}
      height={Math.round(size * 0.4)}
      viewBox="0 0 64 26"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path d="M2 24 Q12 4 32 4 Q52 4 62 24 Z" fill="#222a40" />
      <path d="M14 18 Q22 10 32 10" stroke="#3a4360" stroke-width="2" fill="none" stroke-linecap="round" />
    </svg>
  );
}
