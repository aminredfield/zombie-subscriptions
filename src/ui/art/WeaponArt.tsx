import type { Weapon } from '../../monsters/Monster.js';
import { a11y, type ArtProps } from './svg.js';

export interface WeaponArtProps extends ArtProps {
  weapon: Weapon;
}

/** Stake, salt, mirror, silver and key. 96×96 viewBox. */
export function WeaponArt({ weapon, size = 96, title, class: className }: WeaponArtProps) {
  return (
    <svg
      class={className}
      width={size}
      height={size}
      viewBox="0 0 96 96"
      xmlns="http://www.w3.org/2000/svg"
      {...a11y(title)}
    >
      {weapon === 'stake' && (
        <g>
          <polygon points="42,6 54,6 54,66 48,90 42,66" fill="#a3703c" stroke="#3b2612" stroke-width="2" stroke-linejoin="round" />
          <path d="M46 12 V62 M50 14 V58" stroke="#6b4421" stroke-width="1.6" stroke-linecap="round" />
          <polygon points="45,76 51,76 48,90" fill="#e9c58e" />
        </g>
      )}
      {weapon === 'salt' && (
        <g>
          <rect x="28" y="30" width="40" height="52" rx="9" fill="#e8eefc" stroke="#9aa3b8" stroke-width="2" />
          <path d="M26 30 H70 L66 16 Q48 8 30 16 Z" fill="#9aa3b8" stroke="#6b7596" stroke-width="2" stroke-linejoin="round" />
          <circle cx="42" cy="21" r="1.8" fill="#3a4360" />
          <circle cx="48" cy="19" r="1.8" fill="#3a4360" />
          <circle cx="54" cy="21" r="1.8" fill="#3a4360" />
          <path d="M34 44 V74" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.8" />
          <g fill="#ffffff">
            <circle cx="40" cy="88" r="1.6" />
            <circle cx="49" cy="91" r="1.6" />
            <circle cx="58" cy="88" r="1.6" />
            <circle cx="45" cy="86" r="1.2" />
          </g>
        </g>
      )}
      {weapon === 'mirror' && (
        <g>
          <rect x="43" y="58" width="10" height="32" rx="5" fill="#d4af37" stroke="#8a6d12" stroke-width="2" />
          <circle cx="48" cy="38" r="30" fill="#d4af37" stroke="#8a6d12" stroke-width="2" />
          <circle cx="48" cy="38" r="24" fill="#bfe9ff" />
          <path d="M31 28 Q38 17 50 16" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" fill="none" />
          <path d="M36 52 Q44 58 56 54" stroke="#8fd0f0" stroke-width="2.5" stroke-linecap="round" fill="none" />
        </g>
      )}
      {weapon === 'key' && (
        <g>
          <circle cx="32" cy="30" r="20" fill="#d4af37" stroke="#8a6d12" stroke-width="2.5" />
          <circle cx="32" cy="30" r="9" fill="#10141f" />
          <rect x="46" y="26" width="42" height="9" rx="3" fill="#d4af37" stroke="#8a6d12" stroke-width="2" />
          <rect x="68" y="35" width="8" height="14" rx="2" fill="#d4af37" stroke="#8a6d12" stroke-width="2" />
          <rect x="80" y="35" width="8" height="10" rx="2" fill="#d4af37" stroke="#8a6d12" stroke-width="2" />
          <path d="M20 20 Q26 12 36 12" stroke="#fff3c4" stroke-width="3" stroke-linecap="round" fill="none" />
        </g>
      )}
      {weapon === 'silver' && (
        <g>
          <path d="M38 24 Q48 2 58 24 V68 H38 Z" fill="#d9dde8" stroke="#8d96ad" stroke-width="2" stroke-linejoin="round" />
          <rect x="36" y="52" width="24" height="32" rx="3" fill="#9aa3b8" stroke="#6b7596" stroke-width="2" />
          <path d="M43 26 Q47 14 51 20 M44 36 V66" stroke="#ffffff" stroke-width="3" stroke-linecap="round" fill="none" opacity="0.85" />
          <path d="M36 62 H60" stroke="#6b7596" stroke-width="2" />
        </g>
      )}
    </svg>
  );
}
