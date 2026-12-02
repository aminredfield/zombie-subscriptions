import { HoundArt } from '../art/HoundArt.js';
import './HeroScene.css';

/** A small headstone for the scene. (x, y) is the foot of the stone. */
function Stone({ x, y, scale = 1, lit = false }: { x: number; y: number; scale?: number; lit?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        d="M-11 0 V-20 A11 11 0 0 1 11 -20 V0 Z"
        fill={lit ? '#4a5270' : '#2a3146'}
        stroke={lit ? '#c8b27a' : '#5b6585'}
        stroke-width="1.5"
      />
      <path d="M0 -22 V-8 M-5 -17 H5" stroke={lit ? '#f1e3b5' : '#8a93ab'} stroke-width="2" stroke-linecap="round" />
      <path d="M-14 1 H14" stroke="#0c101a" stroke-width="3" stroke-linecap="round" />
    </g>
  );
}

/**
 * The landing scene: the hound with its lantern on a hill among a few graves,
 * the lantern throwing a cone of light, and fog in front. Decorative.
 */
export function HeroScene() {
  return (
    <svg class="hero-scene" viewBox="0 0 360 170" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="hero-cone" x1="0" y1="0" x2="1" y2="0.6">
          <stop offset="0" stop-color="#ffd24a" stop-opacity="0.5" />
          <stop offset="1" stop-color="#ffd24a" stop-opacity="0" />
        </linearGradient>
        <radialGradient id="hero-fog">
          <stop offset="0" stop-color="#9aa6c2" stop-opacity="0.32" />
          <stop offset="1" stop-color="#9aa6c2" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="hero-halo">
          <stop offset="0" stop-color="#ffd24a" stop-opacity="0.35" />
          <stop offset="1" stop-color="#ffd24a" stop-opacity="0" />
        </radialGradient>
      </defs>
      {/* the hill */}
      <path d="M0 170 V128 Q80 80 176 86 Q268 92 360 118 V170 Z" fill="#121826" />
      <path d="M0 170 V146 Q120 126 220 138 Q300 146 360 140 V170 Z" fill="#0c111c" />
      {/* grass tufts on the crest */}
      <path
        d="M60 104 l3 -7 l2 7 M140 88 l2 -6 l3 6 M232 92 l3 -7 l2 7 M300 106 l2 -6 l3 6"
        stroke="#1f3a22"
        stroke-width="2"
        stroke-linecap="round"
        fill="none"
      />
      <Stone x={58} y={112} scale={1.1} />
      <Stone x={96} y={100} scale={0.8} />
      <Stone x={298} y={122} scale={1.2} lit />
      <Stone x={332} y={130} scale={0.85} />
      {/* the light cone from the lantern down the hill */}
      <path class="hero-scene__cone" d="M226 100 L352 128 L318 168 L236 168 Z" fill="url(#hero-cone)" />
      <circle class="hero-scene__halo" cx="226" cy="100" r="26" fill="url(#hero-halo)" />
      <HoundArt x={124} y={44} size={112} />
      {/* fog in front */}
      <g class="hero-scene__fog">
        <ellipse cx="70" cy="158" rx="120" ry="20" fill="url(#hero-fog)" />
        <ellipse cx="250" cy="162" rx="150" ry="18" fill="url(#hero-fog)" />
      </g>
    </svg>
  );
}
