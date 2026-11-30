import { test, expect } from '@playwright/test';

test('landing page has correct title and heading', async ({ page }) => {
  // Use a relative path so baseURL's sub-path (/zombie-subscriptions/) is preserved.
  // An absolute '/' would drop the sub-path and hit the wrong page.
  await page.goto('./');
  await expect(page).toHaveTitle('Zombie Subscriptions');
  await expect(page.getByRole('heading', { name: 'Zombie Subscriptions' })).toBeVisible();
});
