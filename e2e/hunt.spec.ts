import { test, expect } from './guard.js';
import {
  DEMO_BUTTON,
  expectNoHorizontalScroll,
  expectNoInlineStyles,
  grave,
  gravesRisen,
  savedCounter,
  startDemo,
  tabUntilFocused,
} from './helpers.js';

const CSV = [
  '# SYNTHETIC — all data is fictional',
  'Date,Description,Amount',
  '2026-01-15,VEXA PLAY,-12.99',
  '2026-02-15,VEXA PLAY,-12.99',
  '2026-03-15,VEXA PLAY,-12.99',
].join('\n');

test.describe('the hunt with a mouse', () => {
  test('demo → dossier → No → Kill → "I cancelled it" raises the counter', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await expect(savedCounter(page)).toHaveText('Saved per year: Nothing yet');

    await grave(page, 'Haunt & Stream').click();
    const dialog = page.getByRole('dialog', { name: 'Haunt & Stream' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('+25.0%')).toBeVisible();
    await expect(dialog.getByRole('img', { name: /Price history/ })).toBeVisible();

    await dialog.getByRole('button', { name: /^No/ }).click();
    await dialog.getByRole('button', { name: /^Kill it with the wooden stake/ }).click();
    await dialog.getByRole('button', { name: 'I cancelled it' }).click();

    await expect(savedCounter(page)).toHaveText('Saved per year: $119.88');
    await dialog.getByRole('button', { name: 'Back to the graveyard' }).click();
    await expect(dialog).toBeHidden();

    // A second kill adds to the first.
    await grave(page, 'Crypt Fitness').click();
    await page.getByRole('button', { name: /^No/ }).click();
    await page.getByRole('button', { name: /^Kill it with silver/ }).click();
    await page.getByRole('button', { name: 'I cancelled it' }).click();
    await expect(savedCounter(page)).toHaveText('Saved per year: $659.88');
  });

  test('taming never counts as saved, and Undo works', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await grave(page, 'Wraith Reads').click();
    await page.getByRole('button', { name: /^Yes/ }).click();
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('region', { name: 'Tamed' })).toBeVisible();
    await expect(savedCounter(page)).toHaveText('Saved per year: Nothing yet');

    await page.getByRole('button', { name: 'Undo taming of Wraith Reads' }).click();
    await expect(page.getByRole('region', { name: 'Tamed' })).toBeHidden();
  });

  test('the end-of-hunt report summarises the hunt', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await grave(page, 'Crypt Fitness').click();
    await page.getByRole('button', { name: /^No/ }).click();
    await page.getByRole('button', { name: /^Kill it with silver/ }).click();
    await page.getByRole('button', { name: 'I cancelled it' }).click();
    await page.getByRole('button', { name: 'Back to the graveyard' }).click();

    await page.getByRole('button', { name: 'End the hunt' }).click();
    await expect(page.getByRole('heading', { name: 'End of the hunt' })).toBeVisible();
    await expect(page.getByTestId('report-killed')).toHaveText('1');
    await expect(page.getByTestId('report-saved')).toHaveText('$540.00');
    await expect(page.getByRole('heading', { name: 'Trophies' })).toBeVisible();
  });
});

test.describe('the hunt with only the keyboard', () => {
  test('demo → dossier → No → Kill → "I cancelled it", then Esc and focus return', async ({ page }) => {
    await page.goto('./');
    await tabUntilFocused(page, page.getByRole('button', { name: DEMO_BUTTON }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'The graveyard' })).toBeVisible({ timeout: 15_000 });
    await gravesRisen(page);

    const haunt = grave(page, 'Haunt & Stream');
    await tabUntilFocused(page, haunt);
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Haunt & Stream' });
    await expect(dialog).toBeVisible();

    // Focus is trapped inside the dialog however long we Tab.
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    }

    await tabUntilFocused(page, dialog.getByRole('button', { name: /^No/ }));
    await page.keyboard.press('Space');
    await tabUntilFocused(page, dialog.getByRole('button', { name: /^Kill it with/ }));
    await page.keyboard.press('Enter');
    await tabUntilFocused(page, dialog.getByRole('button', { name: 'I cancelled it' }));
    await page.keyboard.press('Enter');
    await expect(savedCounter(page)).toHaveText('Saved per year: $119.88');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    // The grave moved to "Laid to rest"; focus lands on it.
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.className ?? ''))
      .toContain('grave--killed');
  });

  test('Esc closes a dossier and focus returns to its grave', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    const crypt = grave(page, 'Crypt Fitness');
    await crypt.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(crypt).toBeFocused();
  });

  test('the privacy dialog opens, traps focus, and closes with Esc', async ({ page }) => {
    await page.goto('./');
    const link = page.getByRole('button', { name: 'Nothing leaves your browser' });
    await link.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Nothing leaves your browser' });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("connect-src 'none'");
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(link).toBeFocused();
  });
});

test.describe('own statements', () => {
  test('a chosen .csv file reaches the graveyard', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel('Choose a file').setInputFiles({
      name: 'statement.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(CSV),
    });
    await expect(page.getByRole('heading', { name: 'The graveyard' })).toBeVisible({ timeout: 15_000 });
    await expect(grave(page, 'Vexa Play')).toBeVisible();
    // The statement is never put in the URL.
    expect(page.url()).toBe('http://localhost:4173/zombie-subscriptions/');
  });

  test('a file that is not a statement format is refused with a clear message', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel('Choose a file').setInputFiles({
      name: 'statement.docx',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('PK'),
    });
    await expect(page.getByRole('alert')).toContainText('CSV, Excel (.xlsx) or PDF');
    await expect(page.getByRole('button', { name: DEMO_BUTTON })).toBeVisible();
  });

  test('an unknown layout asks which column is which instead of guessing', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel('Choose a file').setInputFiles({
      name: 'odd.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(
        'Foo,Bar,Baz\n2026-01-15,VEXA PLAY,-12.99\n2026-02-15,VEXA PLAY,-12.99\n2026-03-15,VEXA PLAY,-12.99\n',
      ),
    });
    const dialog = page.getByRole('dialog', { name: 'Which column is which?' });
    await expect(dialog).toBeVisible();

    await dialog.getByRole('button', { name: 'Use these columns' }).click();
    await expect(dialog.getByRole('alert')).toContainText('Choose the Date column');

    await dialog.getByLabel(/Column 1/).selectOption('date');
    await dialog.getByLabel(/Column 2/).selectOption('description');
    await dialog.getByLabel(/Column 3/).selectOption('amount');
    await dialog.getByRole('button', { name: 'Use these columns' }).click();
    await expect(page.getByRole('heading', { name: 'The graveyard' })).toBeVisible({ timeout: 15_000 });
  });

  test('skipped rows are listed with line numbers, never row contents', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel('Choose a file').setInputFiles({
      name: 'messy.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(`${CSV}\nnot-a-date,SECRET MERCHANT,-1.00\n`),
    });
    await expect(page.getByRole('heading', { name: 'The graveyard' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: '1 row skipped' }).click();
    await expect(page.getByText(/^Line 6:/)).toBeVisible();
    await expect(page.getByText('SECRET MERCHANT')).toHaveCount(0);
  });
});

test.describe('small screens and CSP', () => {
  test.use({ viewport: { width: 375, height: 812 } });

  test('at 375 px the document width equals the viewport width on every screen', async ({ page }) => {
    await page.goto('./');
    await expectNoHorizontalScroll(page);

    await page.getByRole('button', { name: DEMO_BUTTON }).click();
    await expect(page.getByRole('heading', { name: 'The graveyard' })).toBeVisible({ timeout: 15_000 });
    await gravesRisen(page);
    await expectNoHorizontalScroll(page);

    await grave(page, 'Haunt & Stream').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoHorizontalScroll(page);

    await page.getByRole('button', { name: /^No/ }).click();
    await page.getByRole('button', { name: /^Kill it with/ }).click();
    await expectNoHorizontalScroll(page);
    await page.getByRole('button', { name: 'I cancelled it' }).click();
    await page.getByRole('button', { name: 'Back to the graveyard' }).click();

    await page.getByRole('button', { name: 'End the hunt' }).click();
    await expect(page.getByRole('heading', { name: 'End of the hunt' })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test('the page has no inline <style> elements or style attributes', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await expectNoInlineStyles(page);
    await grave(page, 'Haunt & Stream').click();
    await expectNoInlineStyles(page);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('the whole flow still passes and nothing animates', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: DEMO_BUTTON }).click();
    // The walk is instant: no waiting for a hound.
    await expect(page.getByRole('heading', { name: 'The graveyard' })).toBeVisible({ timeout: 3_000 });
    await expect(page.getByText('All graves have risen.')).toBeAttached({ timeout: 3_000 });

    const animated = await page.evaluate(() =>
      document.getAnimations().filter((a) => a.playState === 'running').length,
    );
    expect(animated, 'running animations').toBe(0);

    await grave(page, 'Haunt & Stream').click();
    await page.getByRole('button', { name: /^No/ }).click();
    await page.getByRole('button', { name: /^Kill it with/ }).click();
    await page.getByRole('button', { name: 'I cancelled it' }).click();
    await expect(savedCounter(page)).toHaveText('Saved per year: $119.88');
    await expect(page.getByRole('heading', { name: /is dust/ })).toBeVisible();
  });
});
