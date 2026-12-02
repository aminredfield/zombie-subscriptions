import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/preact';
import { Report } from './Report.js';
import { getMonster, kill, resetHunt, startHunt, tame, zombify } from '../../monsters/monsterStore.js';
import { epitaph, epitaphLine } from './epitaph.js';
import { countUpProgress, countUpValue } from './useCountUp.js';
import { reducedMotion } from '../common/motion.js';
import { REPORT_FILENAME } from '../../monsters/reportText.js';
import { doppelganger, ghost, mkCharge, vampire } from '../../test/factories.js';

beforeEach(() => resetHunt());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('epitaphs', () => {
  const dec2 = new Date(2026, 11, 2, 12);
  const killedMonster = (spec: Parameters<typeof mkCharge>[0]) => {
    startHunt([mkCharge(spec)]);
    zombify(spec.id);
    kill(spec.id);
    const m = getMonster(spec.id);
    if (!m) throw new Error('no monster');
    return m;
  };

  it('reads "<name> — <what it did> <amount> a year, <what was done> <date>"', () => {
    const m = killedMonster({ id: 'v', merchant: 'Haunt & Stream', amount: 999, monsters: [vampire()] });
    expect(epitaph(m, dec2)).toBe('Haunt & Stream — drank $119.88 a year, staked Dec 2');
  });

  it.each([
    ['Ghost', [ghost()], 'haunted you for $59.88 a year, salted Dec 2'],
    ['Doppelganger', [doppelganger(['x'])], 'doubled up on $59.88 a year, shattered Dec 2'],
    ['Zombie', [], 'fed on $59.88 a year, silvered Dec 2'],
  ])('fits the weapon of a %s', (_label, found, line) => {
    const m = killedMonster({ id: 'g', amount: 499, monsters: found });
    expect(epitaphLine(m, dec2)).toBe(line);
  });

  it('uses the Ghost raw name on screen', () => {
    const m = killedMonster({ id: 'g', merchant: 'Pmt', rawDescriptor: 'PMT 009182', amount: 499, monsters: [ghost()] });
    expect(epitaph(m, dec2).startsWith('PMT 009182 — ')).toBe(true);
  });
});

describe('count-up', () => {
  it('runs from 0 to exactly 1, eased out', () => {
    expect(countUpProgress(0, 1000)).toBe(0);
    expect(countUpProgress(500, 1000)).toBeGreaterThan(0.5);
    expect(countUpProgress(1000, 1000)).toBe(1);
    expect(countUpProgress(5000, 1000)).toBe(1);
    expect(countUpProgress(10, 0)).toBe(1);
  });

  it('ends on the exact amount', () => {
    expect(countUpValue(59988, 1)).toBe(59988);
    expect(countUpValue(59988, 0)).toBe(0);
    expect(countUpValue(59988, 0.5)).toBe(29994);
  });

  it('with reduced motion the report shows the exact total straight away', () => {
    reducedMotion.value = true;
    startHunt([mkCharge({ id: 'a', amount: 4500 })]);
    zombify('a');
    kill('a');
    render(<Report />);
    expect(screen.getByTestId('report-saved').textContent).toBe('$540.00');
    reducedMotion.value = false;
  });

  it('shows a small tombstone with its epitaph for each kill', () => {
    reducedMotion.value = true;
    startHunt([mkCharge({ id: 'a', merchant: 'Crypt Fitness', amount: 4500 })]);
    zombify('a');
    kill('a');
    render(<Report />);
    const stone = document.querySelector('.trophy-wall .trophy-stone');
    expect(stone?.textContent).toMatch(/^Crypt Fitnessfed on \$540\.00 a year, silvered [A-Z][a-z]{2} \d{1,2}$/);
    reducedMotion.value = false;
  });
});

describe('Report download', () => {
  it('downloads a plain-text summary without raw statement rows', async () => {
    const create = vi.fn<(blob: Blob) => string>(() => 'blob:test');
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() }));
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    startHunt([
      mkCharge({ id: 'a', merchant: 'Wraith Reads', amount: 1399 }),
      mkCharge({ id: 'g', merchant: 'Pmt', rawDescriptor: 'PMT 009182', amount: 499, monsters: [ghost()] }),
      mkCharge({ id: 'c', merchant: 'Crypt Fitness', amount: 4500 }),
    ]);
    zombify('a');
    kill('a');
    zombify('g');
    kill('g');
    tame('c');
    render(<Report />);
    fireEvent.click(screen.getByRole('button', { name: 'Download report' }));

    const link = clicks.mock.contexts[0] as HTMLAnchorElement | undefined;
    expect(link?.download).toBe(REPORT_FILENAME);
    const blob = create.mock.calls[0]?.[0];
    if (!blob) throw new Error('no blob');
    const text = await blob.text();
    expect(text).toContain('Wraith Reads');
    expect(text).toContain('$227.76');
    expect(text).not.toContain('PMT 009182');
    expect(text).not.toMatch(/2026-0\d-\d\d|Jan 15, 2026/);
  });
});
