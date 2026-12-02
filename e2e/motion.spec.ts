import type { Page } from '@playwright/test';
import { test, expect } from './guard.js';
import {
  DEMO_BUTTON,
  animationsSettled,
  expectMoonClearOfText,
  expectNoHorizontalScroll,
  expectNoInlineStyles,
  grave,
  gravesRisen,
  savedCounter,
} from './helpers.js';

const walkHeading = (page: Page) => page.getByRole('heading', { name: 'The hound is walking the graves' });
const graveyardHeading = (page: Page) => page.getByRole('heading', { name: 'The graveyard' });

test.describe('with motion on', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('demo → kill → report: every long sequence is skippable and nothing blocks input', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: DEMO_BUTTON }).click();

    // The walk plays, counting graves; any key skips it.
    await expect(walkHeading(page)).toBeVisible();
    await expect(page.getByTestId('walk-count')).toHaveText(/^\d+ of \d+ found$/);
    const walkStart = Date.now();
    await page.keyboard.press('Shift');
    await expect(graveyardHeading(page)).toBeVisible();
    expect(Date.now() - walkStart, 'the walk ends at once when skipped').toBeLessThan(1500);

    // Graves are rising; a click on the first stone both reveals them all and opens it.
    const haunt = grave(page, 'Haunt & Stream');
    await haunt.click();
    await expect(page.getByText('All graves have risen.')).toBeAttached();
    const dialog = page.getByRole('dialog', { name: 'Haunt & Stream' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('img', { name: /Price history/ })).toBeVisible();
    await expectNoInlineStyles(page);

    // The kill: the moment plays over a result that has already happened.
    await dialog.getByRole('button', { name: /^No/ }).click();
    await dialog.getByRole('button', { name: /^Kill it with the wooden stake/ }).click();
    await expect(dialog.getByRole('button', { name: 'I cancelled it' })).toBeVisible();
    await dialog.getByRole('button', { name: 'I cancelled it' }).click();
    await expect(page.getByTestId('kill-moment')).toBeAttached();
    await expect(savedCounter(page)).toHaveText('Saved per year: $119.88');
    await expect(dialog.getByRole('heading', { name: 'Haunt & Stream is dust' })).toBeVisible();
    // A click skips it at once; the dialog's buttons work throughout.
    await dialog.getByRole('heading', { name: 'Haunt & Stream is dust' }).click();
    await expect(page.getByTestId('kill-moment')).toHaveCount(0, { timeout: 300 });
    await dialog.getByRole('button', { name: 'Back to the graveyard' }).click();
    await expect(dialog).toBeHidden();

    // A second kill: left alone, the moment ends by itself within 1.6 s.
    await grave(page, 'Crypt Fitness').click();
    await page.getByRole('button', { name: /^No/ }).click();
    await page.getByRole('button', { name: /^Kill it with silver/ }).click();
    await page.getByRole('button', { name: 'I cancelled it' }).click();
    await expect(page.getByTestId('kill-moment')).toBeAttached();
    await expect(page.getByTestId('kill-moment')).toHaveCount(0, { timeout: 2000 });
    await expect(savedCounter(page)).toHaveText('Saved per year: $659.88');
    // The counter is never covered by the dialog for good: the spotlight is gone.
    await expect(page.locator('.hud--spotlight')).toHaveCount(0);
    await page.getByRole('button', { name: 'Back to the graveyard' }).click();

    // The report counts up to the exact total and shows a tombstone per kill.
    await page.getByRole('button', { name: 'End the hunt' }).click();
    await expect(page.getByRole('heading', { name: 'End of the hunt' })).toBeVisible();
    await expect(page.getByTestId('report-saved')).toHaveText('$659.88');
    await expect(page.locator('.trophy-stone')).toHaveCount(2);
    await expect(page.locator('.trophy-stone', { hasText: 'Haunt & Stream' })).toContainText(/drank \$119\.88 a year, staked [A-Z][a-z]{2} \d{1,2}/);
    await expectNoInlineStyles(page);
  });

  test('Skip still ends the walk, and any click reveals the rising graves', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: DEMO_BUTTON }).click();
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(graveyardHeading(page)).toBeVisible();
    await page.mouse.click(5, 5);
    await expect(page.getByText('All graves have risen.')).toBeAttached({ timeout: 500 });
    await expect(page.locator('.grave-slot')).toHaveCount(0);
  });

  test('monsters come first, then the sleeping regular subscriptions', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: DEMO_BUTTON }).click();
    await page.getByRole('button', { name: 'Skip' }).click();
    await gravesRisen(page);
    const sleeping = page.getByRole('region', { name: 'Sleeping (regular subscriptions)' });
    await expect(sleeping).toBeVisible();
    await expect(sleeping.getByRole('button', { name: /^Crypt Fitness / })).toBeVisible();
    await expect(page.getByRole('list', { name: 'Graves' }).getByRole('button', { name: /^Haunt & Stream / })).toBeVisible();
    // Hover tilts the stone and lights the eyes; it never blocks the click.
    await grave(page, 'Haunt & Stream').hover();
    await animationsSettled(page);
    const eyes = await grave(page, 'Haunt & Stream')
      .locator('.grave__art .eye-glow')
      .evaluate((el) => getComputedStyle(el).opacity);
    expect(Number(eyes)).toBeGreaterThan(0.9);
  });
});

for (const width of [375, 800, 1280]) {
  test.describe(`layout at ${width} px`, () => {
    test.use({ viewport: { width, height: 860 }, reducedMotion: 'no-preference' });

    test('no horizontal scroll on any screen; the phone HUD is one row of at most 56 px', async ({ page }) => {
      await page.goto('./');
      await expectNoHorizontalScroll(page);
      await expectMoonClearOfText(page);
      await page.getByRole('button', { name: DEMO_BUTTON }).click();
      await expect(walkHeading(page)).toBeVisible();
      await expectNoHorizontalScroll(page);
      await page.getByRole('button', { name: 'Skip' }).click();
      await gravesRisen(page);
      await expectNoHorizontalScroll(page);
      await expectMoonClearOfText(page);

      const hud = page.getByRole('region', { name: 'Hunt status' });
      const box = await hud.boundingBox();
      if (width === 375) {
        expect(box?.height ?? 999, 'phone HUD height').toBeLessThanOrEqual(56);
        await expect(hud.getByRole('button', { name: 'Start over' })).toHaveCount(0);
        // The More menu with the keyboard: open, move, close, focus back on the button.
        const more = hud.getByRole('button', { name: 'More' });
        await more.focus();
        await page.keyboard.press('ArrowDown');
        await expect(page.getByRole('menuitem', { name: 'Start over' })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('menu')).toHaveCount(0);
        await expect(more).toBeFocused();
        // Two columns of smaller stones, each still a comfortable touch target,
        // and the whole demo graveyard in about two screens.
        const layout = await page.evaluate(() => {
          const graves = [...document.querySelectorAll<HTMLElement>('.grave')].map((g) => g.getBoundingClientRect());
          const last = graves[graves.length - 1];
          return {
            sameRow: graves.length > 1 && Math.abs((graves[0]?.top ?? 0) - (graves[1]?.top ?? 1)) < 2,
            smallest: Math.min(...graves.map((r) => Math.min(r.width, r.height))),
            bottom: (last?.bottom ?? 0) + window.scrollY,
            amountsShown: [...document.querySelectorAll('.grave__amount')].some((a) => a.getClientRects().length > 0),
          };
        });
        expect(layout.sameRow, 'the first two graves share a row').toBe(true);
        expect(layout.smallest, 'smallest stone side').toBeGreaterThanOrEqual(44);
        expect(layout.bottom, 'graveyard height').toBeLessThanOrEqual(2 * 860);
        expect(layout.amountsShown, 'per-period price hidden on phones').toBe(false);
      } else {
        await expect(hud.getByRole('button', { name: 'Start over' })).toBeVisible();
      }

      await grave(page, 'Haunt & Stream').click();
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await animationsSettled(page);
      // The chart fills the card.
      const fill = await dialog.getByRole('img', { name: /Price history/ }).evaluate((svg) => {
        const block = svg.closest('.explain__block');
        if (!block) return 0;
        const style = getComputedStyle(block);
        const inner = block.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        return svg.getBoundingClientRect().width / inner;
      });
      expect(fill, 'chart width / card width').toBeGreaterThan(0.98);
      await expectNoHorizontalScroll(page);

      await dialog.getByRole('button', { name: /^No/ }).click();
      await dialog.getByRole('button', { name: /^Kill it with/ }).click();
      // The sticky footer keeps the main action and the amount in view.
      const footer = dialog.locator('.kill__footer');
      await expect(footer.getByRole('button', { name: 'I cancelled it' })).toBeInViewport();
      await expect(footer).toContainText('Saves $119.88 a year');
      await expectNoHorizontalScroll(page);
      await footer.getByRole('button', { name: 'I cancelled it' }).click();
      await expect(page.getByTestId('kill-moment')).toHaveCount(0, { timeout: 2000 });
      // The result sits right under the dust pile, centred.
      const dust = await dialog.evaluate((el) => {
        const stage = el.querySelector('.kill__stage')?.getBoundingClientRect();
        const result = el.querySelector('.kill__result');
        const r = result?.getBoundingClientRect();
        return {
          gap: (r?.top ?? 999) - (stage?.bottom ?? 0),
          align: result ? getComputedStyle(result).textAlign : '',
          stageHeight: stage?.height ?? 999,
        };
      });
      expect(dust.gap, 'space between the dust pile and the result').toBeLessThanOrEqual(16);
      expect(dust.stageHeight, 'art stage height').toBeLessThanOrEqual(124);
      expect(dust.align).toBe('center');
      await dialog.getByRole('button', { name: 'Back to the graveyard' }).click();
      await page.getByRole('button', { name: 'End the hunt' }).click();
      await expect(page.getByRole('heading', { name: 'End of the hunt' })).toBeVisible();
      await expectNoHorizontalScroll(page);
      await expectMoonClearOfText(page);
    });
  });
}
