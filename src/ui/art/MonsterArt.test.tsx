import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/preact';
import { MonsterArt } from './MonsterArt.js';

describe('MonsterArt', () => {
  it('the Doppelganger is one figure and its faded, flipped mirror twin behind it', () => {
    const { container } = render(<MonsterArt kind="Doppelganger" />);
    const groups = [...container.querySelectorAll('g[transform]')];
    const twin = groups.find((g) => g.getAttribute('transform')?.includes('scale(-1 1)'));
    expect(twin, 'a mirrored twin').toBeDefined();
    expect(Number(twin?.getAttribute('opacity'))).toBeLessThan(0.6);
    // The twin is drawn first, so the figure stands in front of it.
    const faces = [...container.querySelectorAll('ellipse[rx="8"]')];
    expect(faces).toHaveLength(2);
    expect(twin?.contains(faces[0] ?? null)).toBe(true);
    expect(twin?.contains(faces[1] ?? null)).toBe(false);
  });

  it('keeps the idle shimmer and eye glow on the Doppelganger', () => {
    const { container } = render(<MonsterArt kind="Doppelganger" />);
    expect(container.querySelector('.idle-shimmer')).not.toBeNull();
    expect(container.querySelectorAll('.eye-glow circle').length).toBeGreaterThanOrEqual(4);
  });

  it('is decorative without a title and an image with one', () => {
    const { container, rerender } = render(<MonsterArt kind="Doppelganger" />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    rerender(<MonsterArt kind="Doppelganger" title="A Doppelganger" />);
    expect(container.querySelector('svg')?.getAttribute('role')).toBe('img');
  });
});
