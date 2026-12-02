import { expect, type Locator, type Page } from '@playwright/test';

export const DEMO_BUTTON = 'Try the haunted demo statement';

/** Open the app and load the haunted demo; resolves once the graveyard is showing. */
export async function startDemo(page: Page): Promise<void> {
  await page.goto('./');
  await page.getByRole('button', { name: DEMO_BUTTON }).click();
  await expect(page.getByRole('heading', { name: 'The graveyard' })).toBeVisible({ timeout: 15_000 });
}

/** Wait until every grave has risen. */
export async function gravesRisen(page: Page): Promise<void> {
  await expect(page.getByText('All graves have risen.')).toBeAttached({ timeout: 15_000 });
  // The last grave is still fading in; wait so measurements (contrast, layout) see the final state.
  await animationsSettled(page);
}

/** Wait until every finite animation has finished. Idle loops (fog, monsters, candle) run forever and are ignored. */
export async function animationsSettled(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    document
      .getAnimations()
      .every((a) => a.playState !== 'running' || a.effect?.getTiming().iterations === Infinity),
  );
}

export const savedCounter = (page: Page): Locator => page.getByTestId('saved-counter');

export const grave = (page: Page, name: string): Locator =>
  page.getByRole('button', { name: new RegExp(`^${name}\\s`) });

/** Press Tab until `target` has focus. Fails if it is never reached. */
export async function tabUntilFocused(page: Page, target: Locator, max = 80): Promise<void> {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Tab never reached the target element');
}

/** The document must not scroll sideways: its width equals the viewport width. */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const widths = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
    inner: window.innerWidth,
  }));
  expect(widths.scroll, 'document scrollWidth').toBe(widths.inner);
  expect(widths.client, 'document clientWidth').toBe(widths.inner);
}

/** CSP style-src 'self': no <style> elements and no style attributes anywhere. */
export async function expectNoInlineStyles(page: Page): Promise<void> {
  const count = await page.evaluate(() => document.querySelectorAll('style, [style]').length);
  expect(count, 'inline <style> elements and style attributes').toBe(0);
}
