import type { DisplayType } from '../../monsters/Monster.js';
import { a11y, type ArtProps } from './svg.js';

/** Zombie and Vampire and friends, plus the sleeping mound and the dust pile. */
export type ArtKind = DisplayType | 'Dormant' | 'Dust';

export interface MonsterArtProps extends ArtProps {
  kind: ArtKind;
}

/** Hand-made inline art, one look per monster type. 64×64 viewBox, no external files. */
export function MonsterArt({ kind, size = 64, title, class: className }: MonsterArtProps) {
  return (
    <svg
      class={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      xmlns="http://www.w3.org/2000/svg"
      {...a11y(title)}
    >
      <ellipse cx="32" cy="58" rx="24" ry="4.5" fill="#222a40" />
      {kind === 'Zombie' && <Zombie />}
      {kind === 'Vampire' && <Vampire />}
      {kind === 'Doppelganger' && <Doppelganger />}
      {kind === 'Ghost' && <Ghost />}
      {kind === 'Trap' && <Trap />}
      {kind === 'Dormant' && <Dormant />}
      {kind === 'Dust' && <Dust />}
    </svg>
  );
}

function Zombie() {
  return (
    <g>
      <rect x="22" y="38" width="20" height="18" rx="4" fill="#4b5d3a" />
      <rect x="8" y="30" width="16" height="6" rx="3" fill="#8fbf6a" transform="rotate(-28 16 33)" />
      <rect x="40" y="38" width="14" height="6" rx="3" fill="#8fbf6a" transform="rotate(20 47 41)" />
      <circle cx="32" cy="26" r="15" fill="#8fbf6a" />
      <path d="M19 20 Q24 10 32 12 Q40 10 45 20 Q38 15 32 17 Q26 15 19 20 Z" fill="#3d4f2d" />
      <path d="M24 21 l5 5 m0 -5 l-5 5 M35 21 l5 5 m0 -5 l-5 5" stroke="#1b2a14" stroke-width="2" stroke-linecap="round" fill="none" />
      <path d="M25 34 h14 M28 32 v4 M32 32 v4 M36 32 v4" stroke="#1b2a14" stroke-width="1.8" stroke-linecap="round" fill="none" />
    </g>
  );
}

function Vampire() {
  return (
    <g>
      <path d="M8 57 L17 36 H47 L56 57 Z" fill="#7a1230" />
      <path d="M17 36 L32 50 L47 36 L41 29 H23 Z" fill="#2a0b16" />
      <circle cx="32" cy="24" r="14" fill="#e9e4f2" />
      <path d="M18 23 Q19 8 32 10 Q45 8 46 23 Q40 15 32 21 Q24 15 18 23 Z" fill="#14101c" />
      <circle cx="26.5" cy="25" r="2.2" fill="#c0143c" />
      <circle cx="37.5" cy="25" r="2.2" fill="#c0143c" />
      <path d="M25 31 Q32 36 39 31" stroke="#14101c" stroke-width="2" fill="none" stroke-linecap="round" />
      <path d="M27.5 32.5 l2 5 l2 -4.2 z M34.5 33 l2 4.2 l2 -5 z" fill="#ffffff" />
    </g>
  );
}

function Doppelganger() {
  return (
    <g>
      <circle cx="40" cy="26" r="14" fill="#f2d98a" />
      <circle cx="36" cy="24" r="1.8" fill="#3a2e12" />
      <circle cx="45" cy="24" r="1.8" fill="#3a2e12" />
      <path d="M35 31 Q40 34 45 31" stroke="#3a2e12" stroke-width="1.8" fill="none" stroke-linecap="round" />
      <circle cx="25" cy="34" r="14" fill="#c9b6ff" stroke="#ffffff" stroke-opacity="0.6" stroke-width="1.5" />
      <circle cx="21" cy="32" r="1.8" fill="#241a4a" />
      <circle cx="30" cy="32" r="1.8" fill="#241a4a" />
      <path d="M20 39 Q25 42 30 39" stroke="#241a4a" stroke-width="1.8" fill="none" stroke-linecap="round" />
      <path d="M33 14 l-4 8 M36 10 l-6 12" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.6" stroke-linecap="round" />
    </g>
  );
}

function Ghost() {
  return (
    <g>
      <path
        d="M14 56 V28 A18 18 0 0 1 50 28 V56 L44.5 51 L39 56 L33.5 51 L28 56 L22.5 51 Z"
        fill="#dfe7ff"
      />
      <ellipse cx="25" cy="28" rx="3.2" ry="4.2" fill="#1c2444" />
      <ellipse cx="39" cy="28" rx="3.2" ry="4.2" fill="#1c2444" />
      <ellipse cx="32" cy="38" rx="3" ry="4" fill="#1c2444" />
    </g>
  );
}

function Trap() {
  return (
    <g>
      <path d="M10 56 L16 34 H48 L54 56 Z" fill="#6b4a1e" />
      <path d="M16 34 L22 18 H42 L48 34 Z" fill="#9a6b2c" />
      <path d="M22 18 L26 10 H38 L42 18 Z" fill="#c58f3e" />
      <path d="M12 56 L20 40 M52 56 L44 40 M24 34 L28 46 M40 34 L36 46" stroke="#2b1a08" stroke-width="2" stroke-linecap="round" fill="none" />
      <path d="M22 40 l4 4 l4 -4 l4 4 l4 -4 l4 4" stroke="#f5e1b8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none" />
      <circle cx="26" cy="26" r="2" fill="#2b1a08" />
      <circle cx="38" cy="26" r="2" fill="#2b1a08" />
    </g>
  );
}
function Dormant() {
  return (
    <g>
      <path d="M14 56 A18 18 0 0 1 50 56 Z" fill="#5a6280" />
      <path d="M22 48 q3 3 6 0 M36 48 q3 3 6 0" stroke="#10141f" stroke-width="2" fill="none" stroke-linecap="round" />
      <path d="M44 22 h8 l-8 9 h8 M52 8 h6 l-6 7 h6" stroke="#cbd0e0" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </g>
  );
}

function Dust() {
  return (
    <g fill="#9aa3b8">
      <ellipse cx="32" cy="52" rx="20" ry="5" />
      <ellipse cx="32" cy="46" rx="13" ry="4.5" fill="#b4bcd2" />
      <circle cx="22" cy="38" r="2.2" />
      <circle cx="40" cy="34" r="1.8" />
      <circle cx="30" cy="28" r="1.5" fill="#b4bcd2" />
      <circle cx="46" cy="42" r="1.6" />
      <circle cx="18" cy="46" r="1.4" fill="#b4bcd2" />
    </g>
  );
}
