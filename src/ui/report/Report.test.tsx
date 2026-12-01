import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/preact';
import { Report } from './Report.js';
import { kill, resetHunt, startHunt, tame, zombify } from '../../monsters/monsterStore.js';
import { REPORT_FILENAME } from '../../monsters/reportText.js';
import { ghost, mkCharge } from '../../test/factories.js';

beforeEach(() => resetHunt());
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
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
