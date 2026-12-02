import './NightSky.css';

/** A few fixed stars (x, y in a 1000×600 sky). Hand-placed so the sky never looks tiled. */
const STARS: ReadonlyArray<readonly [number, number, number]> = [
  [62, 48, 1.4],
  [148, 120, 1],
  [233, 36, 1.2],
  [318, 92, 0.9],
  [402, 30, 1.5],
  [471, 140, 1],
  [556, 64, 1.1],
  [640, 26, 0.9],
  [705, 118, 1.3],
  [912, 160, 1],
  [960, 40, 1.2],
  [26, 190, 1],
  [380, 210, 0.8],
  [600, 190, 0.9],
];

/** One fog tile: soft ellipses. Drawn twice side by side so a -50% drift loops without a seam. */
function FogTile({ x, id }: { x: number; id: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <ellipse cx="160" cy="70" rx="220" ry="46" fill={`url(#${id})`} />
      <ellipse cx="520" cy="88" rx="260" ry="40" fill={`url(#${id})`} />
      <ellipse cx="860" cy="66" rx="200" ry="44" fill={`url(#${id})`} />
    </g>
  );
}

function FogLayer({ layer }: { layer: 1 | 2 | 3 }) {
  const id = `fog-gradient-${layer}`;
  return (
    <svg
      class={`night__fog night__fog--${layer}`}
      viewBox="0 0 2000 140"
      preserveAspectRatio="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stop-color="#9aa6c2" stop-opacity="1" />
          <stop offset="1" stop-color="#9aa6c2" stop-opacity="0" />
        </radialGradient>
      </defs>
      <FogTile x={0} id={id} />
      <FogTile x={1000} id={id} />
    </svg>
  );
}

/**
 * The fixed night behind every screen: sky, moon, stars, a horizon of trees and
 * a fence, and three fog layers drifting at different speeds. Purely
 * decorative: hidden from assistive technology and from the pointer.
 */
export function NightSky() {
  return (
    <div class="night" aria-hidden="true">
      <svg class="night__sky" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMin slice" xmlns="http://www.w3.org/2000/svg">
        <g class="night__stars">
          {STARS.map(([x, y, r], i) => (
            <circle key={i} cx={x} cy={y} r={r} fill="#dfe6ff" class={i % 3 === 0 ? 'night__star--twinkle' : undefined} />
          ))}
        </g>
      </svg>
      <svg class="night__moon" viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <radialGradient id="moon-glow">
            <stop offset="0.35" stop-color="#f4efd9" stop-opacity="0.35" />
            <stop offset="1" stop-color="#f4efd9" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="60" cy="60" r="60" fill="url(#moon-glow)" />
        <circle cx="60" cy="60" r="22" fill="#f4efd9" />
        <circle cx="52" cy="54" r="4" fill="#ddd6bb" />
        <circle cx="67" cy="66" r="3" fill="#ddd6bb" />
        <circle cx="64" cy="50" r="2" fill="#ddd6bb" />
      </svg>
      <FogLayer layer={3} />
      <svg
        class="night__horizon"
        viewBox="0 0 1200 200"
        preserveAspectRatio="xMidYMax slice"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* far hills */}
        <path d="M0 150 Q150 110 320 135 T640 128 T960 120 T1200 132 V200 H0 Z" fill="#0d121c" />
        {/* bare trees */}
        <g fill="#070a10" stroke="#070a10" stroke-linecap="round">
          <path d="M120 150 V92 M120 108 L98 86 M120 100 L140 78 M120 120 L104 110 M140 78 L150 70 M98 86 L90 80" stroke-width="5" fill="none" />
          <path d="M930 140 V70 M930 92 L902 66 M930 84 L958 58 M930 110 L952 98 M958 58 L966 48 M902 66 L894 56" stroke-width="6" fill="none" />
          <path d="M1080 146 V104 M1080 118 L1064 102 M1080 112 L1096 96" stroke-width="4" fill="none" />
          <path d="M300 142 V112 M300 122 L288 110 M300 118 L312 104" stroke-width="3.5" fill="none" />
        </g>
        {/* the fence */}
        <g fill="#080b12">
          <rect x="420" y="146" width="360" height="4" />
          <rect x="420" y="160" width="360" height="4" />
          {Array.from({ length: 13 }, (_, i) => (
            <path key={i} d={`M${426 + i * 28} 176 V140 l4 -8 l4 8 V176 Z`} />
          ))}
        </g>
        {/* near ground */}
        <path d="M0 176 Q300 160 600 172 T1200 168 V200 H0 Z" fill="#06080d" />
      </svg>
      <FogLayer layer={2} />
      <FogLayer layer={1} />
    </div>
  );
}
