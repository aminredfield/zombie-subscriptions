import { useEffect, useRef } from 'preact/hooks';
import type { Weapon } from '../../monsters/Monster.js';
import { MonsterArt, type ArtKind } from '../art/MonsterArt.js';
import { WeaponArt } from '../art/WeaponArt.js';
import { useSkip } from '../common/motion.js';
import { KILL_MOMENT_MS } from './killMomentState.js';
import './KillMoment.css';

const DUST_PARTICLES = 14;
const COINS = 5;

/** Mirror with a crack that draws itself in (Doppelganger). */
function CrackingMirror() {
  return (
    <svg class="kill-moment__mirror" width="112" height="112" viewBox="0 0 96 96" aria-hidden="true">
      <rect x="43" y="58" width="10" height="32" rx="5" fill="#d4af37" stroke="#8a6d12" stroke-width="2" />
      <circle cx="48" cy="38" r="30" fill="#d4af37" stroke="#8a6d12" stroke-width="2" />
      <circle cx="48" cy="38" r="24" fill="#bfe9ff" />
      <path class="kill-moment__crack" pathLength="1" d="M48 14 L44 28 L52 36 L42 46 L50 62" stroke="#10141f" stroke-width="2.2" fill="none" stroke-linejoin="round" />
      <path class="kill-moment__crack" pathLength="1" d="M52 36 L66 32 M44 28 L30 26 M42 46 L28 52" stroke="#10141f" stroke-width="1.6" fill="none" />
    </svg>
  );
}

/** A padlock whose shackle springs open as the key turns (Trap). */
function Padlock() {
  return (
    <svg class="kill-moment__lock" width="96" height="112" viewBox="0 0 80 96" aria-hidden="true">
      <g class="kill-moment__shackle">
        <path d="M22 44 V28 a18 18 0 0 1 36 0 V44" stroke="#9aa3b8" stroke-width="8" fill="none" stroke-linecap="round" />
      </g>
      <rect x="10" y="42" width="60" height="46" rx="8" fill="#6b4a1e" stroke="#2b1a08" stroke-width="3" />
      <circle cx="40" cy="62" r="6" fill="#10141f" />
      <path d="M40 66 V76" stroke="#10141f" stroke-width="5" stroke-linecap="round" />
    </svg>
  );
}

function Strike({ weapon }: { weapon: Weapon }) {
  switch (weapon) {
    case 'stake':
      return <WeaponArt weapon="stake" size={112} class="kill-moment__strike kill-moment__strike--stake" />;
    case 'salt':
      return (
        <>
          <WeaponArt weapon="salt" size={96} class="kill-moment__strike kill-moment__strike--salt" />
          <span class="kill-moment__grains">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} class="kill-moment__grain" />
            ))}
          </span>
        </>
      );
    case 'mirror':
      return <CrackingMirror />;
    case 'key':
      return (
        <>
          <Padlock />
          <WeaponArt weapon="key" size={80} class="kill-moment__strike kill-moment__strike--key" />
        </>
      );
    case 'silver':
      return <WeaponArt weapon="silver" size={104} class="kill-moment__strike kill-moment__strike--silver" />;
  }
}

/** Send each coin from where it sits to the HUD counter, with the Web Animations API (no style attributes). */
function flyCoins(coins: readonly HTMLElement[]): Animation[] {
  const counter = document.querySelector('[data-hud-counter]');
  if (!counter) return [];
  const target = counter.getBoundingClientRect();
  const tx = target.left + target.width * 0.7;
  const ty = target.top + target.height / 2;
  const animations: Animation[] = [];
  coins.forEach((coin, i) => {
    if (typeof coin.animate !== 'function') return;
    const from = coin.getBoundingClientRect();
    const dx = tx - (from.left + from.width / 2);
    const dy = ty - (from.top + from.height / 2);
    animations.push(
      coin.animate(
        [
          { transform: 'translate(0, 0) scale(0.6)', opacity: 0 },
          { transform: 'translate(0, -24px) scale(1)', opacity: 1, offset: 0.2 },
          { transform: `translate(${dx}px, ${dy}px) scale(0.5)`, opacity: 0.9 },
        ],
        { duration: 650, delay: 650 + i * 70, easing: 'cubic-bezier(0.55, 0, 0.75, 0.3)', fill: 'both' },
      ),
    );
  });
  return animations;
}

export interface KillMomentProps {
  weapon: Weapon;
  monster: ArtKind;
  /** Called once: when the moment ends or is skipped. */
  onDone: () => void;
}

/**
 * The kill moment: the weapon strikes, the monster crumbles into dust, coins fly
 * to the Saved counter. Decoration over a result that already happened; at most
 * 1.6 s, and any click or key ends it at once. Never rendered with reduced motion.
 */
export function KillMoment({ weapon, monster, onDone }: KillMomentProps) {
  const coinsRef = useRef<HTMLSpanElement>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const coins = coinsRef.current ? [...coinsRef.current.querySelectorAll<HTMLElement>('.kill-moment__coin')] : [];
    const flights = flyCoins(coins);
    const timer = window.setTimeout(() => doneRef.current(), KILL_MOMENT_MS);
    return () => {
      window.clearTimeout(timer);
      flights.forEach((a) => a.cancel());
    };
  }, []);

  useSkip(true, () => doneRef.current());

  return (
    <div class={`kill-moment kill-moment--${weapon}`} aria-hidden="true" data-testid="kill-moment">
      <MonsterArt kind={monster} size={120} still class="kill-moment__monster" />
      <span class="kill-moment__dust">
        {Array.from({ length: DUST_PARTICLES }, (_, i) => (
          <span key={i} class="kill-moment__speck" />
        ))}
      </span>
      <Strike weapon={weapon} />
      <span class="kill-moment__coins" ref={coinsRef}>
        {Array.from({ length: COINS }, (_, i) => (
          <span key={i} class="kill-moment__coin" />
        ))}
      </span>
    </div>
  );
}
