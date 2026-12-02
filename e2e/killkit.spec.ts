import { readFile } from 'node:fs/promises';
import type { Download, Page } from '@playwright/test';
import { test, expect } from './guard.js';
import { animationsSettled, expectNoHorizontalScroll, grave, gravesRisen, openKitStep, savedCounter, startDemo } from './helpers.js';

/** Today's date the way the letters write it. The browser and the test share the machine clock. */
const longToday = (): string =>
  new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

/** A local date `days` from today, as YYYY-MM-DD and as "March 20, 2026". */
function inDays(days: number): { iso: string; long: string } {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { iso, long: d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }) };
}

async function downloaded(page: Page, click: () => Promise<void>): Promise<{ download: Download; text: string }> {
  const pending = page.waitForEvent('download');
  await click();
  const download = await pending;
  const path = await download.path();
  return { download, text: await readFile(path, 'utf8') };
}

async function openKill(page: Page, name: string | RegExp, no: RegExp = /^No/): Promise<void> {
  const target = typeof name === 'string' ? grave(page, name) : page.getByRole('button', { name });
  await target.click();
  await page.getByRole('dialog').getByRole('button', { name: no }).click();
  await page.getByRole('button', { name: /^Kill it with/ }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'Kill kit' })).toBeVisible();
}

test.describe('kill kit', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('a Vampire: recipe link, copy letter shows "Copied", letter and dispute download', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await openKill(page, 'Haunt & Stream');
    const dialog = page.getByRole('dialog');

    const link = dialog.getByRole('link', { name: /Open the cancel page for Haunt & Stream/ });
    await expect(link).toHaveAttribute('href', /^https:\/\/[a-z0-9-]+\.example\//);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');

    // Only the first step starts open; the letters live in later steps.
    await openKitStep(dialog, 'Fill in the letters');
    await openKitStep(dialog, 'Cancellation letter');
    await openKitStep(dialog, 'Dispute message');
    await dialog.getByLabel('Your name').fill('Ada Gravewood');
    await dialog.getByLabel('Last 4 digits of the card').fill('12a');
    await expect(dialog.getByRole('alert').filter({ hasText: '4 digits' })).toBeVisible();
    await dialog.getByLabel('Last 4 digits of the card').fill('1234');
    await expect(dialog.getByRole('alert').filter({ hasText: '4 digits' })).toHaveCount(0);

    await dialog.getByRole('button', { name: 'Copy cancellation letter' }).click();
    await expect(dialog.getByRole('status').filter({ hasText: /^Copied$/ })).toBeVisible();
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    expect(clip).toContain('Please cancel my subscription to Haunt & Stream');
    expect(clip).toContain('card ending in 1234');

    const letter = await downloaded(page, () =>
      dialog.getByRole('button', { name: 'Download cancellation letter (.txt)' }).click(),
    );
    expect(letter.download.suggestedFilename()).toBe('cancellation-letter-haunt-stream.txt');
    expect(letter.text).toContain(longToday());
    expect(letter.text).toContain('Haunt & Stream');
    expect(letter.text).toContain('card ending in 1234');
    expect(letter.text).toContain('+25.0%');
    expect(letter.text).toContain('Ada Gravewood');

    const dispute = await downloaded(page, () =>
      dialog.getByRole('button', { name: 'Download dispute message (.txt)' }).click(),
    );
    expect(dispute.download.suggestedFilename()).toBe('dispute-letter-haunt-stream.txt');
    expect(dispute.text).toContain('Haunt & Stream');
    expect(dispute.text).toContain(longToday());
    expect(dispute.text).not.toMatch(/\bsection\b|\bact\b|guarantee/i);

    await dialog.getByRole('button', { name: 'I cancelled it' }).click();
    await expect(savedCounter(page)).toHaveText('Saved per year: $119.88');
    // Nothing typed is kept anywhere the browser stores things.
    const stored = await page.evaluate(() => window.localStorage.length + window.sessionStorage.length);
    expect(stored).toBe(0);
    expect(page.url()).not.toContain('1234');
  });

  test('a Ghost: raw name, "Do you recognise this charge?", find-out steps first, then killed', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await grave(page, 'PMT 009182').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { level: 2, name: 'PMT 009182' })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Do you recognise this charge?' })).toBeVisible();
    await dialog.getByRole('button', { name: "No, I don't recognise it" }).click();
    await expect(dialog.getByRole('heading', { name: 'It is a Zombie now' })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Do you recognise this charge?' })).toHaveCount(0);
    await dialog.getByRole('button', { name: /^Kill it with salt/ }).click();

    const headings = await dialog.getByRole('heading', { level: 4 }).allTextContents();
    const findOut = headings.indexOf('First, find out who is charging you');
    const cancel = headings.findIndex((h) => h.startsWith('How to cancel'));
    expect(findOut).toBeGreaterThanOrEqual(0);
    expect(findOut).toBeLessThan(cancel);
    await expect(dialog).toContainText('Once you know who it is, sign in to their website');
    await expect(dialog).not.toContainText(/\bPmt\b/);

    await dialog.getByRole('button', { name: 'I cancelled it' }).click();
    await expect(savedCounter(page)).toHaveText('Saved per year: $59.88');
  });

  test('a Doppelganger: the two graves differ by billing day, and the kit says which twin stays', async ({
    page,
  }) => {
    await startDemo(page);
    await gravesRisen(page);
    await expect(page.getByRole('button', { name: /^Grimbyte Cloud billed on the 15th / })).toBeVisible();
    const late = page.getByRole('button', { name: /^Grimbyte Cloud billed on the 28th / });
    await expect(late).toBeVisible();
    await openKill(page, /^Grimbyte Cloud billed on the 28th /);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('This kills the series billed on the 28th');
    await expect(dialog).toContainText('Its twin, billed on the 15th');
    await dialog.getByRole('button', { name: 'I cancelled it' }).click();
    await expect(savedCounter(page)).toHaveText('Saved per year: $155.88');
    await dialog.getByRole('button', { name: 'Back to the graveyard' }).click();
    // The twin is still hunting.
    await expect(page.getByRole('button', { name: /^Grimbyte Cloud billed on the 15th .*eats/ })).toBeVisible();
  });

  test('a Trap from a pasted email: prefill, nothing saved until Add, countdown, .ics, kill', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    const end = inDays(5);
    await page.getByRole('button', { name: 'Add a trap' }).click();
    const form = page.getByRole('dialog', { name: 'Add a trap' });
    await form.getByText('Have the signup email? Paste it to fill the form').click();
    await form
      .getByLabel('Email text (optional)')
      .fill(
        `Welcome to Vexa Play!\nYour free trial ends on ${end.long}. After that you will be charged $9.99 per month.`,
      );
    await form.getByRole('button', { name: 'Fill the form from this email' }).click();
    await expect(form.getByLabel('Service name')).toHaveValue('Vexa Play');
    await expect(form.getByLabel('Trial ends on')).toHaveValue(end.iso);
    await expect(form.getByLabel('Price after the trial')).toHaveValue('9.99');
    await expect(form.getByLabel('Currency')).toHaveValue('USD');
    await expect(form.getByRole('radio', { name: 'Monthly' })).toBeChecked();
    await expect(form).toContainText('Nothing is saved until you press Add');
    // Not added yet.
    await expect(grave(page, 'Vexa Play')).toHaveCount(0);

    // A past date is refused.
    await form.getByLabel('Trial ends on').fill(inDays(-1).iso);
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(form.getByRole('alert')).toContainText('past');
    await expect(form.getByLabel('Trial ends on')).toHaveAttribute('aria-invalid', 'true');

    await form.getByLabel('Trial ends on').fill(end.iso);
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(form).toBeHidden();

    const trap = grave(page, 'Vexa Play');
    await expect(trap).toContainText('Converts to paid in 5 days');
    await expect(trap).toContainText('would cost $119.88 / year');
    await trap.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Will you keep it after the trial?' })).toBeVisible();
    await dialog.getByRole('button', { name: /^No/ }).click();
    await dialog.getByRole('button', { name: /^Kill it with the key/ }).click();
    await expect(dialog.getByText('Key', { exact: true })).toBeVisible();

    await openKitStep(dialog, 'Reminder');
    const ics = await downloaded(page, () =>
      dialog.getByRole('button', { name: 'Download calendar reminder (.ics)' }).click(),
    );
    await expect(dialog.getByRole('heading', { name: 'Dispute message' })).toHaveCount(0);
    expect(ics.download.suggestedFilename()).toBe('cancel-reminder-vexa-play.ics');
    expect(ics.text.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.text.replace(/\r\n/g, '')).not.toContain('\n');
    expect(ics.text).toContain(`DTSTART;VALUE=DATE:${end.iso.replace(/-/g, '')}\r\n`);
    expect(ics.text).toContain('BEGIN:VALARM\r\n');
    expect(ics.text).toContain('TRIGGER:-P2D\r\n');

    await dialog.getByRole('button', { name: 'I cancelled it' }).click();
    await expect(savedCounter(page)).toHaveText('Saved per year: $119.88');
  });

  test('Download report: counts and savings, no statement rows', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await openKill(page, 'Crypt Fitness');
    await page.getByRole('button', { name: 'I cancelled it' }).click();
    await page.getByRole('button', { name: 'Back to the graveyard' }).click();
    await openKill(page, 'PMT 009182', /^No/);
    await page.getByRole('button', { name: 'I cancelled it' }).click();
    await page.getByRole('button', { name: 'Back to the graveyard' }).click();
    await grave(page, 'Wraith Reads').click();
    await page.getByRole('button', { name: /^Yes/ }).click();
    await page.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('button', { name: 'End the hunt' }).click();
    await expect(page.getByRole('heading', { name: 'End of the hunt' })).toBeVisible();

    const report = await downloaded(page, () => page.getByRole('button', { name: 'Download report' }).click());
    expect(report.download.suggestedFilename()).toBe('zombie-subscriptions-report.txt');
    expect(report.text).toContain('Monsters killed: 2');
    expect(report.text).toContain('Tamed: 1');
    expect(report.text).toContain('USD: $599.88');
    expect(report.text).toContain('Crypt Fitness');
    expect(report.text).toContain('an unrecognised charge');
    expect(report.text).not.toContain('PMT 009182');
    expect(report.text).not.toMatch(/\d{4}-\d{2}-\d{2}/);
  });
});

test.describe('kill kit at 375 px', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('the Vampire chart fills the card and keeps readable labels; kit and trap dialog fit', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await grave(page, 'Haunt & Stream').click();
    const chart = page.getByRole('img', { name: /Price history/ });
    await expect(chart).toBeVisible();
    await animationsSettled(page);
    const sizes = await chart.evaluate((svg) => {
      const block = svg.closest('.explain__block');
      const style = block ? getComputedStyle(block) : null;
      const inner = block && style
        ? block.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        : 0;
      const label = svg.querySelector('text');
      return {
        chart: svg.getBoundingClientRect().width,
        inner,
        font: label ? label.getBoundingClientRect().height : 0,
      };
    });
    expect(sizes.chart).toBeGreaterThanOrEqual(sizes.inner - 1);
    expect(sizes.font).toBeGreaterThanOrEqual(12);
    await expectNoHorizontalScroll(page);

    await page.getByRole('button', { name: /^No/ }).click();
    await page.getByRole('button', { name: /^Kill it with/ }).click();
    await expectNoHorizontalScroll(page);
    await page.getByRole('button', { name: 'Back to the dossier' }).click();
    // Escape right away, before the dossier has moved focus to its heading.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();

    await page.getByRole('button', { name: 'Add a trap' }).click();
    await expect(page.getByRole('dialog', { name: 'Add a trap' })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
});
