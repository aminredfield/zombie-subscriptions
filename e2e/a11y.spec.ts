import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect } from './guard.js';
import { grave, gravesRisen, startDemo } from './helpers.js';

/** Fail on serious or critical WCAG A/AA violations. */
async function expectNoSeriousViolations(page: Page, where: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const summary = serious.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
  expect(summary, `serious or critical axe violations on ${where}`).toEqual([]);
}

test.describe('accessibility (axe)', () => {
  test('landing', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectNoSeriousViolations(page, 'the landing screen');
  });

  test('landing with the privacy dialog open', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: 'Nothing leaves your browser' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoSeriousViolations(page, 'the privacy dialog');
  });

  test('graveyard', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await expectNoSeriousViolations(page, 'the graveyard');
  });

  test('dossier of a Vampire (with the price chart)', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await grave(page, 'Haunt & Stream').click();
    await expect(page.getByRole('dialog', { name: 'Haunt & Stream' })).toBeVisible();
    await expectNoSeriousViolations(page, 'the Vampire dossier');
  });

  test('dossier of a Ghost, and of a Doppelganger', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);
    await page.getByRole('button', { name: /^Pmt / }).click();
    await expect(page.getByRole('dialog')).toContainText('Unknown recurring charge — check it.');
    await expectNoSeriousViolations(page, 'the Ghost dossier');
    await page.keyboard.press('Escape');

    await page.getByRole('button', { name: /^Grimbyte Cloud / }).first().click();
    await expect(page.getByRole('dialog')).toContainText('also being charged here');
    await expectNoSeriousViolations(page, 'the Doppelganger dossier');
  });

  test('kill view, tamed pen, laid-to-rest and report', async ({ page }) => {
    await startDemo(page);
    await gravesRisen(page);

    await grave(page, 'Wraith Reads').click();
    await page.getByRole('button', { name: /^Yes/ }).click();
    await page.getByRole('button', { name: 'Close' }).click();

    await grave(page, 'Crypt Fitness').click();
    await page.getByRole('button', { name: /^No/ }).click();
    await page.getByRole('button', { name: /^Kill it with/ }).click();
    await expectNoSeriousViolations(page, 'the Kill view');
    await page.getByRole('button', { name: 'I cancelled it' }).click();
    await expectNoSeriousViolations(page, 'the dust view');
    await page.getByRole('button', { name: 'Back to the graveyard' }).click();
    await expectNoSeriousViolations(page, 'the graveyard with a tamed pen and a laid-to-rest pen');

    await page.getByRole('button', { name: 'End the hunt' }).click();
    await expect(page.getByRole('heading', { name: 'End of the hunt' })).toBeVisible();
    await expectNoSeriousViolations(page, 'the report');
  });

  test('parser question dialogs', async ({ page }) => {
    await page.goto('./');
    await page.getByLabel('Choose a file').setInputFiles({
      name: 'odd.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('Foo,Bar,Baz\n2026-01-15,VEXA PLAY,-12.99\n'),
    });
    await expect(page.getByRole('dialog', { name: 'Which column is which?' })).toBeVisible();
    await expectNoSeriousViolations(page, 'the column mapping dialog');
  });
});
