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

// ── Billing day, countdown and calendar arithmetic ───────────────────────────

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

const WEEKDAYS_PLURAL = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'] as const;

const DAY_MS = 86_400_000;

/** 1 → "1st", 2 → "2nd", 11 → "11th", 22 → "22nd". */
export function ordinal(n: number): string {
  const lastTwo = n % 100;
  if (lastTwo >= 11 && lastTwo <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

function parts(iso: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

/**
 * Where a charge lands, from its latest date: "billed on the 15th" (monthly),
 * "billed on Mondays" (weekly), "billed on March 15" (yearly). Empty for a bad date.
 */
export function billingDay(interval: 'weekly' | 'monthly' | 'yearly', latestIso: string): string {
  const p = parts(latestIso);
  if (!p) return '';
  if (interval === 'monthly') return `billed on the ${ordinal(p.d)}`;
  if (interval === 'yearly') return `billed on ${MONTH_NAMES[p.m - 1] ?? ''} ${p.d}`;
  const weekday = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  return `billed on ${WEEKDAYS_PLURAL[weekday] ?? ''}`;
}

/** The user's local calendar date as "YYYY-MM-DD". */
export function todayIso(now: Date): string {
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${mm}-${dd}`;
}

/** Whole calendar days from the user's local today to `iso`. Negative when it is past; NaN for a bad date. */
export function daysUntil(iso: string, now: Date): number {
  const p = parts(iso);
  if (!p) return Number.NaN;
  const target = Date.UTC(p.y, p.m - 1, p.d);
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / DAY_MS);
}

/** "Converts to paid in 5 days", "in 1 day", "today", or "… 2 days ago". */
export function formatCountdown(days: number): string {
  if (Number.isNaN(days)) return 'Trial end date unknown';
  if (days === 0) return 'Converts to paid today';
  if (days === 1) return 'Converts to paid in 1 day';
  if (days > 1) return `Converts to paid in ${days} days`;
  if (days === -1) return 'Converted to paid 1 day ago';
  return `Converted to paid ${-days} days ago`;
}

/** Add whole days to an ISO date (calendar arithmetic in UTC, so no daylight-saving drift). */
export function addDaysIso(iso: string, days: number): string {
  const p = parts(iso);
  if (!p) return iso;
  return new Date(Date.UTC(p.y, p.m - 1, p.d) + days * DAY_MS).toISOString().slice(0, 10);
}

/** True when "YYYY-MM-DD" names a real calendar day (rejects 2026-02-30). */
export function isRealDate(iso: string): boolean {
  const p = parts(iso);
  if (!p) return false;
  const d = new Date(Date.UTC(p.y, p.m - 1, p.d));
  return d.getUTCFullYear() === p.y && d.getUTCMonth() === p.m - 1 && d.getUTCDate() === p.d;
}

/** "March 15, 2026" in the user's local time zone, for letters. */
export function formatLongDate(date: Date): string {
  return `${MONTH_NAMES[date.getMonth()] ?? ''} ${date.getDate()}, ${date.getFullYear()}`;
}
