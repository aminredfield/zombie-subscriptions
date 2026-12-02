import type { DisplayType } from '../../monsters/Monster.js';
import { a11y, type ArtProps } from './svg.js';
import './MonsterArt.css';

/** Zombie and Vampire and friends, plus the sleeping mound and the dust pile. */
export type ArtKind = DisplayType | 'Dormant' | 'Dust';

export interface MonsterArtProps extends ArtProps {
  kind: ArtKind;
  /** No idle loop (badges, small icons). */
  still?: boolean;
}

/**
 * Hand-made inline art, one look per monster type. 64×64 viewBox, no external files.
 * Moving parts carry idle-* classes (MonsterArt.css); eye-glow parts light up
 * when the grave is hovered or focused.
 */
export function MonsterArt({ kind, size = 64, title, class: className, still = false }: MonsterArtProps) {
  const classes = ['monster-art', `monster-art--${kind.toLowerCase()}`, still ? 'monster-art--still' : '', className ?? '']
    .filter(Boolean)
    .join(' ');
  return (
    <svg class={classes} width={size} height={size} viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" {...a11y(title)}>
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

/** Two glowing eyes: hidden until the grave is hovered or focused. */
function EyeGlow({ eyes, color }: { eyes: ReadonlyArray<readonly [number, number]>; color: string }) {
  return (
    <g class="eye-glow">
      {eyes.map(([cx, cy]) => (
        <g key={`${cx}-${cy}`}>
          <circle cx={cx} cy={cy} r="6" fill={color} opacity="0.35" />
          <circle cx={cx} cy={cy} r="2.6" fill={color} />
        </g>
      ))}
    </g>
  );
}

function Zombie() {
  return (
    <g class="idle-sway">
      <rect x="22" y="38" width="20" height="18" rx="4" fill="#4b5d3a" />
      <rect x="8" y="30" width="16" height="6" rx="3" fill="#8fbf6a" transform="rotate(-28 16 33)" />
      <rect x="40" y="38" width="14" height="6" rx="3" fill="#8fbf6a" transform="rotate(20 47 41)" />
      <circle cx="32" cy="26" r="15" fill="#8fbf6a" />
      <path d="M19 20 Q24 10 32 12 Q40 10 45 20 Q38 15 32 17 Q26 15 19 20 Z" fill="#3d4f2d" />
      <path d="M24 21 l5 5 m0 -5 l-5 5 M35 21 l5 5 m0 -5 l-5 5" stroke="#1b2a14" stroke-width="2" stroke-linecap="round" fill="none" />
      <path d="M25 34 h14 M28 32 v4 M32 32 v4 M36 32 v4" stroke="#1b2a14" stroke-width="1.8" stroke-linecap="round" fill="none" />
      <EyeGlow eyes={[[26.5, 23.5], [37.5, 23.5]]} color="#d4ff7a" />
    </g>
  );
}

function Vampire() {
  return (
    <g>
      <g class="idle-cape">
        <path d="M8 57 L17 36 H47 L56 57 Z" fill="#7a1230" />
      </g>
      <path d="M17 36 L32 50 L47 36 L41 29 H23 Z" fill="#2a0b16" />
      <circle cx="32" cy="24" r="14" fill="#e9e4f2" />
      <path d="M18 23 Q19 8 32 10 Q45 8 46 23 Q40 15 32 21 Q24 15 18 23 Z" fill="#14101c" />
      <circle cx="26.5" cy="25" r="2.2" fill="#c0143c" />
      <circle cx="37.5" cy="25" r="2.2" fill="#c0143c" />
      <path d="M25 31 Q32 36 39 31" stroke="#14101c" stroke-width="2" fill="none" stroke-linecap="round" />
      <path d="M27.5 32.5 l2 5 l2 -4.2 z M34.5 33 l2 4.2 l2 -5 z" fill="#ffffff" />
      <EyeGlow eyes={[[26.5, 25], [37.5, 25]]} color="#ff3b5c" />
    </g>
  );
}

/** One hooded figure, pale and hollow-eyed. Drawn twice: the figure, and its faded mirror twin. */
function Figure({ robe, face, eyes }: { robe: string; face: string; eyes: string }) {
  return (
    <g>
      {/* robe and hood */}
      <path d="M14 57 Q15 40 22 33 Q19 22 24 15 Q32 8 40 15 Q45 22 42 33 Q49 40 50 57 Z" fill={robe} />
      {/* long arms hanging at the sides */}
      <path d="M20 38 Q14 46 16 54 M44 38 Q50 46 48 54" stroke={robe} stroke-width="4" stroke-linecap="round" fill="none" />
      {/* the face inside the hood */}
      <ellipse cx="32" cy="25" rx="8" ry="9.5" fill={face} />
      <ellipse cx="28.8" cy="24" rx="1.9" ry="2.8" fill={eyes} />
      <ellipse cx="35.2" cy="24" rx="1.9" ry="2.8" fill={eyes} />
      <path d="M29.5 30.5 Q32 31.6 34.5 30.5" stroke={eyes} stroke-width="1.2" stroke-linecap="round" fill="none" />
    </g>
  );
}

/**
 * The Doppelganger: a pale figure with its eerie mirror twin standing just
 * behind it, offset, flipped and faded, edged in cold light. The shimmer runs
 * across the twin.
 */
function Doppelganger() {
  return (
    <g>
      {/* the mirror twin: flipped, nudged up and right, faded */}
      <g transform="translate(74 -4) scale(-1 1)" opacity="0.5">
        <Figure robe="#5d6fa8" face="#cfe3ff" eyes="#0e1430" />
        <path
          d="M14 57 Q15 40 22 33 Q19 22 24 15 Q32 8 40 15 Q45 22 42 33 Q49 40 50 57"
          stroke="#bfe9ff"
          stroke-width="1.2"
          fill="none"
        />
      </g>
      <g class="idle-shimmer">
        <path d="M44 12 l10 -5 M44 26 l14 -7 M46 40 l10 -5" stroke="#e8f6ff" stroke-width="1.6" stroke-linecap="round" opacity="0.7" />
      </g>
      {/* the figure */}
      <Figure robe="#3b3552" face="#ece8f2" eyes="#16121f" />
      <EyeGlow eyes={[[28.8, 24], [35.2, 24], [45.2, 20], [38.8, 20]]} color="#d9f2ff" />
    </g>
  );
}

function Ghost() {
  return (
    <g class="idle-float">
      <path d="M14 56 V28 A18 18 0 0 1 50 28 V56 L44.5 51 L39 56 L33.5 51 L28 56 L22.5 51 Z" fill="#dfe7ff" />
      <ellipse cx="25" cy="28" rx="3.2" ry="4.2" fill="#1c2444" />
      <ellipse cx="39" cy="28" rx="3.2" ry="4.2" fill="#1c2444" />
      <ellipse cx="32" cy="38" rx="3" ry="4" fill="#1c2444" />
      <EyeGlow eyes={[[25, 28], [39, 28]]} color="#7fd8ff" />
    </g>
  );
}

/** A toothed trap: the top jaw slowly opens and snaps shut on its hinge; eyes watch from the dark inside. */
function Trap() {
  return (
    <g>
      <ellipse cx="32" cy="53" rx="25" ry="5" fill="#3a2a14" />
      <path d="M6 50 H58" stroke="#6b4a1e" stroke-width="3" stroke-linecap="round" />
      {/* the dark inside and the eyes */}
      <path d="M10 46 Q32 30 54 46 Z" fill="#120c06" />
      <circle cx="26" cy="41" r="1.8" fill="#ffb347" />
      <circle cx="38" cy="41" r="1.8" fill="#ffb347" />
      {/* bottom jaw with teeth up */}
      <path d="M8 46 H56 V50 H8 Z" fill="#9a6b2c" stroke="#2b1a08" stroke-width="1.5" />
      <path d="M12 46 l3 -6 l3 6 M22 46 l3 -6 l3 6 M32 46 l3 -6 l3 6 M42 46 l3 -6 l3 6" fill="#f5e1b8" stroke="#2b1a08" stroke-width="1" />
      {/* top jaw with teeth down, hinged at the left */}
      <g class="idle-jaw">
        <path d="M8 42 Q32 22 56 42 L56 38 Q32 16 8 38 Z" fill="#c58f3e" stroke="#2b1a08" stroke-width="1.5" />
        <path d="M14 39 l3 6 l3 -6 M24 33 l3 6 l3 -6 M34 32 l3 6 l3 -6 M44 36 l3 6 l3 -6" fill="#f5e1b8" stroke="#2b1a08" stroke-width="1" />
      </g>
      <circle cx="8" cy="42" r="3" fill="#2b1a08" />
      <EyeGlow eyes={[[26, 41], [38, 41]]} color="#ffb347" />
    </g>
  );
}

function Dormant() {
  return (
    <g>
      <path d="M14 56 A18 18 0 0 1 50 56 Z" fill="#5a6280" />
      <path d="M22 48 q3 3 6 0 M36 48 q3 3 6 0" stroke="#10141f" stroke-width="2" fill="none" stroke-linecap="round" />
      <g class="idle-zzz">
        <path d="M44 22 h8 l-8 9 h8" stroke="#cbd0e0" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
      </g>
      <g class="idle-zzz idle-zzz--late">
        <path d="M52 8 h6 l-6 7 h6" stroke="#cbd0e0" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round" />
      </g>
      <EyeGlow eyes={[[25, 48], [39, 48]]} color="#b9c6ff" />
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
