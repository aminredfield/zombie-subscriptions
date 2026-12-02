import { useEffect, useState } from 'preact/hooks';
import './Odometer.css';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

/** A reel's resting place before it rolls: blank, for leading digits. */
export const BLANK = -1;

const isDigit = (c: string | undefined): boolean => c !== undefined && /^\d$/.test(c);

/**
 * The characters of `text`, keyed from the right so a digit column keeps its
 * identity (and rolls instead of jumping) when the amount grows a digit.
 * Before it is `ready`, leading digits sit blank and the rest on 0, so a fresh
 * amount reads "$0.00" and rolls up, never "$000.00".
 */
export function odometerCells(
  text: string,
  ready = true,
): Array<{ key: string; char: string; digit: number | null }> {
  const chars = [...text];
  let inDecimals = false;
  return chars.map((char, i) => {
    const fromRight = chars.length - 1 - i;
    let digit: number | null = null;
    if (char === '.') inDecimals = true;
    else if (!isDigit(char) && char !== ',') inDecimals = false; // a new amount ("$1.00 · €2.00")
    if (isDigit(char)) {
      const next = chars[i + 1];
      // Only whole-number digits that are not the last one start blank; cents always show 0.
      const leading = !inDecimals && (isDigit(next) || next === ',');
      digit = ready ? Number(char) : leading ? BLANK : 0;
    }
    return { key: `${digit === null ? 'c' : 'd'}${fromRight}`, char, digit };
  });
}

export interface OdometerProps {
  text: string;
  /** Wait before rolling, so coins can land first (the kill moment). */
  late?: boolean;
}

/**
 * Visual only (aria-hidden): every digit is a column (blank, then 0–9) that slides to its
 * value, so a change rolls like an odometer; a glint crosses it on each change.
 * The accessible amount lives in the HUD's status text.
 */
export function Odometer({ text, late = false }: OdometerProps) {
  // Mount with every reel on 0, then move to the value on the next frame, so the
  // first amount rolls up too. With reduced motion there is no transition: it is instant.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof window.requestAnimationFrame !== 'function') {
      setReady(true);
      return;
    }
    const frame = window.requestAnimationFrame(() => setReady(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  return (
    <span class={`odo${late ? ' odo--late' : ''}`} aria-hidden="true">
      {odometerCells(text, ready).map((cell) =>
        cell.digit === null ? (
          <span key={cell.key} class="odo__char">
            {cell.char}
          </span>
        ) : (
          <span key={cell.key} class="odo__cell">
            <span class={`odo__reel ${cell.digit === BLANK ? 'odo-blank' : `odo-d${cell.digit}`}`}>
              <span />
              {DIGITS.map((d) => (
                <span key={d}>{d}</span>
              ))}
            </span>
          </span>
        ),
      )}
      <span key={text} class="odo__glint" />
    </span>
  );
}
