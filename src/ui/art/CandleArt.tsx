/** A short candle with a flickering flame, for the interrogation card. Decorative. */
export function CandleArt() {
  return (
    <svg class="candle" width="28" height="44" viewBox="0 0 28 44" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="14" cy="12" r="11" fill="#ffd24a" opacity="0.18" />
      <g class="candle__flame">
        <path d="M14 3 Q19 10 14 17 Q9 10 14 3 Z" fill="#ffb347" />
        <path d="M14 8 Q16.5 12 14 16 Q11.5 12 14 8 Z" fill="#fff3c4" />
      </g>
      <path d="M14 17 V20" stroke="#2b1a08" stroke-width="1.5" />
      <path d="M8 20 H20 V40 H8 Z" fill="#e9e2cf" />
      <path d="M8 22 Q11 26 10 30" stroke="#cfc6ae" stroke-width="1.5" fill="none" />
      <path d="M4 40 H24" stroke="#5b6585" stroke-width="3" stroke-linecap="round" />
    </svg>
  );
}
