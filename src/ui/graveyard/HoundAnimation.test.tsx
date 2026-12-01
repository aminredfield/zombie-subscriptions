import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/preact';
import { HoundAnimation, WALK_MS } from './HoundAnimation.js';
import { beginSession, phase, resetSession } from '../../monsters/parseSession.js';
import { reducedMotion } from '../common/motion.js';
import demoCsv from '../../fixtures/demo-statement.SYNTHETIC.csv?raw';

describe('HoundAnimation (the parsing walk)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetSession();
    beginSession(demoCsv);
  });
  afterEach(() => {
    vi.useRealTimers();
    reducedMotion.value = false;
    resetSession();
  });

  it('is the progress indicator: a hound walks and there is no progress bar', () => {
    reducedMotion.value = false;
    render(<HoundAnimation />);
    expect(document.querySelector('.walk__hound.anim-walk')).not.toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.getByRole('img', { name: /walking along a row of graves/ })).toBeTruthy();
  });

  it('keeps walking for the minimum time, then shows the graveyard', () => {
    reducedMotion.value = false;
    render(<HoundAnimation />);
    void act(() => {
      vi.advanceTimersByTime(WALK_MS - 100);
    });
    expect(phase.value).toBe('parsing');
    void act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(phase.value).toBe('hunt');
  });

  it('Skip ends the walk at once', () => {
    reducedMotion.value = false;
    render(<HoundAnimation />);
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(phase.value).toBe('hunt');
  });

  it('with reduced motion the hound is a static illustration and the walk does not delay', () => {
    reducedMotion.value = true;
    render(<HoundAnimation />);
    expect(document.querySelector('.anim-walk')).toBeNull();
    expect(document.querySelector('.anim-bob')).toBeNull();
    expect(screen.getByRole('img', { name: /standing among the graves/ })).toBeTruthy();
    void act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(phase.value).toBe('hunt');
  });

  it('announces what is happening and focuses its heading', () => {
    render(<HoundAnimation />);
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'The hound is walking the graves' }));
    expect(screen.getByRole('status').textContent).toContain('Reading your statement');
  });
});
