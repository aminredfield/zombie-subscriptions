import { useEffect, useRef, useState } from 'preact/hooks';
import { formatMoney } from '../../utils/currency.js';
import { formatDisplayDate } from '../../utils/date.js';
import type { PricePoint } from './priceSeries.js';

/** Used until the real width is measured (and where nothing can be measured, as in tests). */
const FALLBACK_W = 320;
const H = 170;
const PAD = { left: 14, right: 14, top: 30, bottom: 34 };
const LABEL_SIZE = 13;

/** The width of an element, kept current as it resizes. 0 until known. */
function useWidth(ref: { current: HTMLElement | null }): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // clientWidth ignores transforms, so the dialog's entrance scale does not shrink the chart.
    const measure = (): void => setWidth(Math.floor(el.clientWidth));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

export interface PriceChartProps {
  points: readonly PricePoint[];
  currency: string;
}

/** Spoken summary used as the chart's text alternative. */
export function chartSummary(points: readonly PricePoint[], currency: string): string {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return 'No price history.';
  return `Price history: ${formatMoney(first.minor, currency)} on ${formatDisplayDate(first.date)}, ${
    last.minor === first.minor ? 'unchanged' : last.minor > first.minor ? 'rising' : 'falling'
  } to ${formatMoney(last.minor, currency)} on ${formatDisplayDate(last.date)}.`;
}

/** Price per charge over time, drawn as inline SVG. Every value is also in the charge list. */
export function PriceChart({ points, currency }: PriceChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const measured = useWidth(wrapRef);
  const W = measured > 0 ? measured : FALLBACK_W;
  if (points.length === 0) return null;

  const minorValues = points.map((p) => p.minor);
  const lo = Math.min(...minorValues);
  const hi = Math.max(...minorValues);
  const span = hi - lo || 1;
  const times = points.map((p) => Date.parse(p.date));
  const t0 = Math.min(...times);
  const tSpan = Math.max(...times) - t0 || 1;

  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number): number => {
    const t = times[i];
    return (
      PAD.left + (t === undefined || Number.isNaN(t) ? i / Math.max(points.length - 1, 1) : (t - t0) / tSpan) * innerW
    );
  };
  const y = (minor: number): number => PAD.top + (1 - (minor - lo) / span) * innerH;

  const coords = points.map((p, i) => ({ cx: x(i), cy: y(p.minor), p }));
  const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.cx.toFixed(1)} ${c.cy.toFixed(1)}`).join(' ');
  const first = coords[0];
  const last = coords[coords.length - 1];
  /** The first point where the price went up: it pulses once when the chart opens. */
  const rise = coords.find((c, i) => i > 0 && c.p.minor > (coords[i - 1]?.p.minor ?? c.p.minor));
  const summary = chartSummary(points, currency);

  return (
    <div class="chart-wrap" ref={wrapRef}>
      <svg
        class="chart"
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={summary}
      >
        <title>{summary}</title>
        <line x1={PAD.left} x2={W - PAD.right} y1={y(hi)} y2={y(hi)} stroke="#3a4360" stroke-width="1" />
        <line x1={PAD.left} x2={W - PAD.right} y1={y(lo)} y2={y(lo)} stroke="#3a4360" stroke-width="1" />
        <path
          class="chart__line"
          d={line}
          pathLength="1"
          fill="none"
          stroke="#ff8fa3"
          stroke-width="2.5"
          stroke-linejoin="round"
          stroke-linecap="round"
        />
        {coords.map((c) => (
          <circle key={`${c.p.date}-${c.cx}`} cx={c.cx} cy={c.cy} r="3.5" fill="#ffb3c1" />
        ))}
        {rise && <circle class="chart__rise" cx={rise.cx} cy={rise.cy} r="5" fill="none" stroke="#ffb3c1" stroke-width="2" />}
        {first && (
          <text
            x={first.cx}
            y={first.cy - 10}
            fill="#eef1fa"
            font-size={LABEL_SIZE}
            font-family="system-ui, sans-serif"
            text-anchor="start"
          >
            {formatMoney(first.p.minor, currency)}
          </text>
        )}
        {last && last !== first && (
          <text
            x={last.cx}
            y={last.cy - 10}
            fill="#eef1fa"
            font-size={LABEL_SIZE}
            font-family="system-ui, sans-serif"
            text-anchor="end"
          >
            {formatMoney(last.p.minor, currency)}
          </text>
        )}
        {first && (
          <text
            x={PAD.left}
            y={H - 10}
            fill="#b4bcd2"
            font-size={LABEL_SIZE}
            font-family="system-ui, sans-serif"
            text-anchor="start"
          >
            {formatDisplayDate(first.p.date)}
          </text>
        )}
        {last && last !== first && (
          <text
            x={W - PAD.right}
            y={H - 10}
            fill="#b4bcd2"
            font-size={LABEL_SIZE}
            font-family="system-ui, sans-serif"
            text-anchor="end"
          >
            {formatDisplayDate(last.p.date)}
          </text>
        )}
      </svg>
    </div>
  );
}
