import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/preact';
import { HoundAnimation, WALK_MS, passTime } from './HoundAnimation.js';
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
    expect(document.querySelector('.walk__lane.anim-walk')).not.toBeNull();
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
  it('counts the graves as the hound passes them, and lights each one', () => {
    reducedMotion.value = false;
    render(<HoundAnimation />);
    const total = document.querySelectorAll('.walk__grave').length;
    expect(total).toBeGreaterThanOrEqual(5);
    expect(screen.getByTestId('walk-count').textContent).toBe(`0 of ${total} found`);
    void act(() => {
      vi.advanceTimersByTime(passTime(2, total));
    });
    expect(screen.getByTestId('walk-count').textContent).toBe(`3 of ${total} found`);
    expect(document.querySelectorAll('.walk__grave--lit')).toHaveLength(3);
    void act(() => {
      vi.advanceTimersByTime(WALK_MS);
    });
    expect(phase.value).toBe('hunt');
  });

  it('the hound moves with a transform on a full-width lane', () => {
    reducedMotion.value = false;
    render(<HoundAnimation />);
    expect(document.querySelector('.walk__track .walk__lane.anim-walk .walk__hound')).not.toBeNull();
    expect(document.querySelector('.walk__ground')).not.toBeNull();
  });

  it('any key skips the walk', () => {
    reducedMotion.value = false;
    render(<HoundAnimation />);
    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(phase.value).toBe('hunt');
  });

  it('any click skips the walk', () => {
    reducedMotion.value = false;
    render(<HoundAnimation />);
    fireEvent.pointerDown(document.body);
    expect(phase.value).toBe('hunt');
  });
});
