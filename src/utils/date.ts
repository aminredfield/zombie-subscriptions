/**
 * date.ts
 * Date display helpers. No date library; ISO "YYYY-MM-DD" in, readable text out.
 */

const display = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/** "2026-01-15" → "Jan 15, 2026". Returns the input unchanged when it is not a valid date. */
export function formatDisplayDate(iso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? iso : display.format(date);
}

/** "Jan 3, 2026 to Oct 3, 2026". */
export function formatDateSpan(startIso: string, endIso: string): string {
  return `${formatDisplayDate(startIso)} to ${formatDisplayDate(endIso)}`;
}
