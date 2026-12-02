/**
 * samples.ts
 * The SYNTHETIC sample files in samples/ and how each one is built. Shared by
 * `npm run samples` and the test that keeps the committed files in sync.
 */
import { layoutBandStatement } from './gravebankBand.js';
import { gravebankXlsx } from './gravebankXlsx.js';
import { writePdf } from './pdfWriter.js';

export const SAMPLE_FILES: Readonly<Record<string, () => Uint8Array>> = {
  'gravebank-statement.SYNTHETIC.pdf': () => writePdf(layoutBandStatement()),
  'gravebank-statement.SYNTHETIC.xlsx': () => gravebankXlsx(),
};
