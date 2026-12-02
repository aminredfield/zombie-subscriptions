/**
 * unzip.ts — open an .xlsx/.xlsm archive without being fooled by a zip bomb.
 *
 * Every entry is checked from the zip directory before anything is inflated:
 * at most 200 entries, at most 20 MB uncompressed in total, and no entry that
 * expands more than 100 times. (Entries under 10 KB are exempt from the ratio
 * rule: a few KB of repetitive XML can compress very well and is harmless.)
 * Only the parts the reader asks for are inflated.
 */
import { unzipSync, type Unzipped } from 'fflate';

export const ARCHIVE_LIMITS = {
  maxEntries: 200,
  maxTotalBytes: 20 * 1024 * 1024,
  maxRatio: 100,
  ratioFloorBytes: 10 * 1024,
} as const;

export class ArchiveRefused extends Error {
  constructor(readonly reason: 'entries' | 'size' | 'ratio') {
    super(`Archive refused: ${reason}`);
    this.name = 'ArchiveRefused';
  }
}

/** The wanted entries of a zip, or ArchiveRefused when it breaks a limit. */
export function safeUnzip(data: Uint8Array, wanted: (name: string) => boolean): Unzipped {
  let entries = 0;
  let total = 0;
  return unzipSync(data, {
    filter(file) {
      entries += 1;
      if (entries > ARCHIVE_LIMITS.maxEntries) throw new ArchiveRefused('entries');
      total += file.originalSize;
      if (total > ARCHIVE_LIMITS.maxTotalBytes) throw new ArchiveRefused('size');
      if (file.originalSize >= ARCHIVE_LIMITS.ratioFloorBytes) {
        const ratio = file.size === 0 ? Infinity : file.originalSize / file.size;
        if (ratio > ARCHIVE_LIMITS.maxRatio) throw new ArchiveRefused('ratio');
      }
      return wanted(file.name);
    },
  });
}
