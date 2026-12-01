/**
 * reportText.ts
 * The end-of-hunt report as plain text. It is a summary: counts, per-currency
 * totals and the services that were killed. It holds no statement rows (no raw
 * descriptors, no transaction dates, no per-transaction amounts). A Ghost is
 * listed as "an unrecognised charge" rather than by its statement text.
 */

import { formatMoney } from '../utils/currency.js';
import { formatLongDate } from '../utils/date.js';
import type { Monster } from './Monster.js';
import { savedPerYear } from './savedCounter.js';

export const REPORT_FILENAME = 'zombie-subscriptions-report.txt';

function reportName(m: Monster): string {
  return m.types.includes('Ghost') ? 'an unrecognised charge' : m.name;
}

export function buildReportText(monsters: readonly Monster[], now: Date = new Date()): string {
  const killed = monsters.filter((m) => m.state === 'killed');
  const tamed = monsters.filter((m) => m.state === 'tamed');
  const stillHaunting = monsters.length - killed.length - tamed.length;
  const saved = savedPerYear(monsters);

  const lines: string[] = [
    'Zombie Subscriptions: end of the hunt',
    formatLongDate(now),
    '',
    `Monsters killed: ${killed.length}`,
    `Tamed: ${tamed.length}`,
    `Still haunting you: ${stillHaunting}`,
    '',
    'Saved per year',
  ];

  if (saved.length === 0) lines.push('  Nothing yet');
  for (const entry of saved) {
    lines.push(`  ${entry.currency === '' ? 'No currency' : entry.currency}: ${formatMoney(entry.minor, entry.currency)}`);
  }

  if (killed.length > 0) {
    lines.push('', 'Killed');
    for (const m of killed) {
      lines.push(`  - ${reportName(m)}: ${formatMoney(m.charge.annualCost, m.charge.currency)} / year`);
    }
  }

  lines.push('', 'Made in your browser. This summary holds no statement rows.');
  return lines.join('\n');
}
