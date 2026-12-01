import { describe, it, expect, afterEach, vi } from 'vitest';
import { render } from '@testing-library/preact';
import { PriceChart } from './PriceChart.js';

const points = [
  { date: '2026-01-03', minor: 799 },
  { date: '2026-05-03', minor: 899 },
  { date: '2026-10-03', minor: 999 },
];

afterEach(() => vi.restoreAllMocks());

describe('PriceChart', () => {
  it('draws at the width of its container, in real pixels, with readable labels', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 327 } as DOMRect);
    const { container } = render(<PriceChart points={points} currency="USD" />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('327');
    expect(svg?.getAttribute('viewBox')).toBe(`0 0 327 ${svg?.getAttribute('height') ?? ''}`);
    for (const text of container.querySelectorAll('text')) {
      expect(Number(text.getAttribute('font-size'))).toBeGreaterThanOrEqual(12);
    }
  });

  it('falls back to a fixed width when nothing can be measured', () => {
    const { container } = render(<PriceChart points={points} currency="USD" />);
    expect(container.querySelector('svg')?.getAttribute('width')).toBe('320');
  });
});
