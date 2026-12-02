/**
 * PDF and Excel statements end to end, with SYNTHETIC files built in memory by
 * the test builders (nothing is written to disk or committed). The guard
 * fixture fails on any CSP violation, console error or off-origin request, so
 * every import below also proves pdf.js and the Excel reader stay inside the
 * page's CSP.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from './guard.js';
import { animationsSettled, expectNoHorizontalScroll, grave, gravesRisen, openKitStep } from './helpers.js';
import { OWNER, graveRecords, layoutStatement } from '../src/test/gravebank.js';
import { writePdf } from '../src/test/pdfWriter.js';
import { gravebankXlsx } from '../src/test/gravebankXlsx.js';
import { layoutBandStatement } from '../src/test/gravebankBand.js';
import { irregularRecords } from '../src/test/gravebankIrregular.js';

const pdfBuffer = (scanned = false): Buffer => Buffer.from(writePdf(layoutStatement(graveRecords(), { linesPerPage: 40 }), scanned));

async function choose(page: Page, name: string, mimeType: string, buffer: Buffer): Promise<void> {
  await page.goto('./');
  await page.getByLabel('Choose a file').setInputFiles({ name, mimeType, buffer });
}

async function expectNoSeriousViolations(page: Page, where: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`),
    `serious axe violations on ${where}`,
  ).toEqual([]);
}

async function answerDirection(page: Page): Promise<void> {
  const dialog = page.getByRole('dialog', { name: 'Which of these are money you paid?' });
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await expect(dialog.getByRole('checkbox', { name: /Оплата по карте · 18/ })).toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: /^Поступление · \d+$/ })).not.toBeChecked();
  await expect(dialog.getByRole('checkbox', { name: /Возврат оплаты · 1/ })).not.toBeChecked();
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'The graveyard' })).toBeVisible({ timeout: 15_000 });
}

async function expectNoOwnerData(page: Page): Promise<void> {
  const text = await page.evaluate(() => document.body.innerText);
  for (const secret of [OWNER.name, OWNER.passport, OWNER.birthDate, OWNER.account]) expect(text).not.toContain(secret);
}

test.describe('PDF statements', () => {
  test('a text PDF: direction question, then a Ghost "Card payment · merchant …1882"', async ({ page }) => {
    await choose(page, 'gravebank.pdf', 'application/pdf', pdfBuffer());
    await answerDirection(page);
    await gravesRisen(page);
    const ghost = grave(page, 'Card payment · merchant …1882');
    await expect(ghost).toBeVisible();
    await expect(ghost).toContainText('Ghost');
    await expect(grave(page, 'Grimbyte Cloud')).toBeVisible();
    await expectNoOwnerData(page);
    await ghost.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { level: 2, name: 'Card payment · merchant …1882' })).toBeVisible();
    await expect(dialog).toContainText('Unknown recurring charge — check it.');
    await expectNoOwnerData(page);
  });

  test('a PDF whose header is a band of two-line labels still reaches the Ghost', async ({ page }) => {
    await choose(page, 'gravebank-band.pdf', 'application/pdf', Buffer.from(writePdf(layoutBandStatement())));
    await answerDirection(page);
    await gravesRisen(page);
    await expect(grave(page, 'Card payment · merchant …1882')).toContainText('Ghost');
    await expect(grave(page, 'Grimbyte Cloud')).toBeVisible();
    await expectNoOwnerData(page);
  });

  test('irregular purchases only: no monsters, a clear empty graveyard', async ({ page }) => {
    await choose(page, 'irregular.pdf', 'application/pdf', Buffer.from(writePdf(layoutBandStatement(irregularRecords()))));
    const dialog = page.getByRole('dialog', { name: 'Which of these are money you paid?' });
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    await expect(dialog.getByRole('checkbox', { name: /^Оплата по карте · \d+$/ })).toBeChecked();
    await dialog.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('heading', { name: 'No recurring charges found' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Nothing is feeding on your card.')).toBeVisible();
    await expect(page.locator('.grave')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Add a trap' })).toHaveCount(1);
    await expectNoSeriousViolations(page, 'the empty graveyard');
    await page.getByRole('button', { name: 'Try the demo' }).click();
    await gravesRisen(page);
    await expect(grave(page, 'Haunt & Stream')).toBeVisible();
  });

  test('a scanned PDF shows its message and stays on the landing screen', async ({ page }) => {
    await choose(page, 'scan.pdf', 'application/pdf', pdfBuffer(true));
    await expect(page.getByRole('alert')).toHaveText('This PDF is a scanned image. Export a CSV or a text PDF from your bank.', {
      timeout: 15_000,
    });
    await expect(page.getByRole('button', { name: 'Try the haunted demo statement' })).toBeVisible();
  });
});

test.describe('Excel statements', () => {
  test('a two-sheet workbook: the statement sheet is picked, then the expected monsters', async ({ page }) => {
    await choose(page, 'gravebank.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', Buffer.from(gravebankXlsx()));
    await answerDirection(page);
    await gravesRisen(page);
    await expect(grave(page, 'Card payment · merchant …1882')).toContainText('Ghost');
    await expect(grave(page, 'Grimbyte Cloud')).toBeVisible();
    await expect(grave(page, 'Haunt and Stream')).toBeVisible();
    await expect(page.getByTestId('graveyard-summary')).toHaveText(/^\d+ graves · .+ a year at stake$/);
    await expectNoOwnerData(page);
  });

  test('two statement-like sheets: asks which, with names and row counts', async ({ page }) => {
    await choose(page, 'twin.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', Buffer.from(gravebankXlsx({ twinSheet: true })));
    const dialog = page.getByRole('dialog', { name: 'Which sheet has your transactions?' });
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    await expect(dialog.getByRole('radio', { name: /Card · \d+ rows with a date/ })).toBeChecked();
    await expect(dialog.getByRole('radio', { name: /Card copy · \d+ rows with a date/ })).toBeVisible();
    await dialog.getByRole('button', { name: 'Use this sheet' }).click();
    await answerDirection(page);
  });

  test('.xls and .ods ask for .xlsx or CSV', async ({ page }) => {
    for (const name of ['old.xls', 'sheet.ods']) {
      await choose(page, name, 'application/octet-stream', Buffer.from('not read'));
      await expect(page.getByRole('alert')).toHaveText('Save it as .xlsx or CSV and try again.');
    }
  });
});

test.describe('calm UI defaults', () => {
  test('summary line, calm cards, collapsed charges, first kit step open', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByText('or use your own statement')).toHaveCount(0);
    await expect(page.getByText(/CSV, Excel or PDF/)).toHaveCount(1);
    await page.getByRole('button', { name: 'Try the haunted demo statement' }).click();
    await gravesRisen(page);
    await expect(page.getByTestId('graveyard-summary')).toHaveText(/^7 graves · \$[\d,]+\.\d{2} a year at stake$/);
    await expect(page.getByText('Open a grave to see its dossier', { exact: false })).toHaveCount(0);
    await expect(page.getByText(/Found a free trial/)).toHaveCount(0);
    const haunt = grave(page, 'Haunt & Stream');
    await expect(haunt).not.toContainText('/ month');
    await expect(haunt).not.toContainText('billed on');
    await expect(page.getByRole('button', { name: /^Grimbyte Cloud billed on the 15th / })).toBeVisible();

    await haunt.click();
    const dialog = page.getByRole('dialog');
    const charges = dialog.getByText('Show all 10 charges');
    await expect(charges).toBeVisible();
    await expect(dialog.getByRole('table')).toBeHidden();
    await charges.click();
    await expect(dialog.getByRole('table')).toBeVisible();

    await dialog.getByRole('button', { name: /^No/ }).click();
    await dialog.getByRole('button', { name: /^Kill it with/ }).click();
    const steps = dialog.locator('details.kit-step__details');
    await expect(steps).toHaveCount(4);
    expect(await steps.evaluateAll((all) => all.map((d) => (d as HTMLDetailsElement).open))).toEqual([true, false, false, false]);
    await expect(dialog.getByRole('heading', { name: 'Cancellation letter' })).toBeVisible();
    await openKitStep(dialog, 'Cancellation letter');
    await expect(dialog.getByRole('button', { name: 'Copy cancellation letter' })).toBeVisible();
  });

  test('add a trap: the form first, the email paste behind a closed disclosure', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Try the haunted demo statement' }).click();
    await gravesRisen(page);
    await page.getByRole('button', { name: 'Add a trap' }).click();
    const form = page.getByRole('dialog', { name: 'Add a trap' });
    await expect(form.getByLabel('Service name')).toBeVisible();
    await expect(form.getByLabel('Email text (optional)')).toBeHidden();
    await expect(form.getByRole('radio', { name: 'Monthly' })).toBeChecked();
    const price = await form.getByLabel('Price after the trial').boundingBox();
    const currency = await form.getByLabel('Currency').boundingBox();
    expect(Math.abs((price?.y ?? 0) - (currency?.y ?? 1)), 'price and currency share a row').toBeLessThan(2);
  });

  test('add a trap in one click with the sample signup email; nothing rises until Add', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Try the haunted demo statement' }).click();
    await gravesRisen(page);
    await page.getByRole('button', { name: 'Add a trap' }).click();
    const form = page.getByRole('dialog', { name: 'Add a trap' });
    await form.getByText('Have the signup email? Paste it to fill the form').click();
    await form.getByRole('button', { name: 'Use a sample signup email' }).click();
    await expect(form.getByLabel('Email text (optional)')).toHaveValue(/^SYNTHETIC SAMPLE/);
    await expect(form.getByLabel('Service name')).toHaveValue('Hollowbell Radio');
    const end = await page.evaluate(() => {
      const d = new Date();
      d.setDate(d.getDate() + 14);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    });
    await expect(form.getByLabel('Trial ends on')).toHaveValue(end);
    await expect(form.getByLabel('Price after the trial')).toHaveValue('7.99');
    await expect(form.getByLabel('Currency')).toHaveValue('USD');
    await expect(form.getByRole('status')).toContainText('Nothing is saved until you press Add');
    await expect(grave(page, 'Hollowbell Radio')).toHaveCount(0);
    await expectNoSeriousViolations(page, 'the Add a trap dialog filled from the sample email');
    await form.getByRole('button', { name: 'Add' }).click();
    await expect(form).toBeHidden();
    await expect(grave(page, 'Hollowbell Radio')).toBeVisible();
  });
});

for (const width of [375, 1280]) {
  test.describe(`imports at ${width} px`, () => {
    test.use({ viewport: { width, height: 860 } });

    test('the direction question and the imported graveyard are axe clean and never scroll sideways', async ({ page }) => {
      await choose(page, 'gravebank.pdf', 'application/pdf', pdfBuffer());
      await expect(page.getByRole('dialog', { name: 'Which of these are money you paid?' })).toBeVisible({ timeout: 15_000 });
      await expectNoSeriousViolations(page, `the direction question at ${width} px`);
      await expectNoHorizontalScroll(page);
      await page.getByRole('button', { name: 'Continue' }).click();
      await gravesRisen(page);
      await animationsSettled(page);
      await expectNoSeriousViolations(page, `the imported graveyard at ${width} px`);
      await expectNoHorizontalScroll(page);
    });
  });
}
