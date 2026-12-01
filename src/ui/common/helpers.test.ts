import { describe, it, expect, vi, afterEach } from 'vitest';
import { downloadText } from './download.js';
import { copyText } from '../killview/clipboard.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('downloadText', () => {
  function stubUrl(): {
    create: ReturnType<typeof vi.fn>;
    revoke: ReturnType<typeof vi.fn>;
  } {
    const create = vi.fn(() => 'blob:test');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    return { create, revoke };
  }

  it('saves the text as a file with the given name, through a temporary link', () => {
    const { create } = stubUrl();
    const clicks = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    downloadText('letter.txt', 'Hello\nWorld');

    const link = clicks.mock.contexts[0] as HTMLAnchorElement | undefined;
    expect(link?.download).toBe('letter.txt');
    expect(link?.href).toBe('blob:test');
    expect(create).toHaveBeenCalledTimes(1);
    const blob = create.mock.calls[0]?.[0] as Blob;
    expect(blob.type).toBe('text/plain;charset=utf-8');
    expect(blob.size).toBe(11);
  });

  it('removes the temporary link from the page', () => {
    stubUrl();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadText('a.txt', 'x');
    expect(document.querySelector('a[download]')).toBeNull();
  });

  it('uses the given mime type', () => {
    const { create } = stubUrl();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadText('a.ics', 'x', 'text/calendar');
    expect((create.mock.calls[0]?.[0] as Blob).type).toBe('text/calendar;charset=utf-8');
  });

  it('keeps CRLF line endings as they are', () => {
    const { create } = stubUrl();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadText('a.ics', 'A\r\nB\r\n', 'text/calendar');
    const blob = create.mock.calls[0]?.[0] as Blob;
    expect(blob.size).toBe(6);
  });

  it('releases the blob shortly after', () => {
    vi.useFakeTimers();
    const { revoke } = stubUrl();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    downloadText('a.txt', 'x');
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith('blob:test');
  });
});

describe('copyText', () => {
  it('copies and says so', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await copyText('hello')).toBe('copied');
    expect(writeText).toHaveBeenCalledWith('hello');
  });

  it('is unavailable when the browser has no clipboard', async () => {
    vi.stubGlobal('navigator', {});
    expect(await copyText('hello')).toBe('unavailable');
  });

  it('is unavailable when the clipboard has no writeText', async () => {
    vi.stubGlobal('navigator', { clipboard: {} });
    expect(await copyText('hello')).toBe('unavailable');
  });

  it('is unavailable (not an error) when permission is refused', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: () => Promise.reject(new Error('denied')) },
    });
    expect(await copyText('hello')).toBe('unavailable');
  });
});
