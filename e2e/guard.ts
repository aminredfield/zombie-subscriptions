/**
 * guard.ts
 * A Playwright `test` that fails when the page breaks the privacy rules:
 *  - any securitypolicyviolation event (CSP breach),
 *  - any console error or uncaught page error,
 *  - any request that leaves the page's own origin.
 */
import { test as base, expect } from '@playwright/test';

const ORIGIN = 'http://localhost:4173';

export const test = base.extend<{ guard: string[] }>({
  guard: [
    async ({ page }, use) => {
      const problems: string[] = [];

      page.on('console', (message) => {
        if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
      });
      page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
      page.on('request', (request) => {
        const url = new URL(request.url());
        if (url.protocol.startsWith('http') && url.origin !== ORIGIN) {
          problems.push(`request left the origin: ${request.url()}`);
        }
      });

      await page.addInitScript(() => {
        const w = window as unknown as { __cspViolations?: string[] };
        document.addEventListener(
          'securitypolicyviolation',
          (event) => {
            (w.__cspViolations ??= []).push(`${event.violatedDirective} ${event.blockedURI}`);
          },
          true,
        );
      });

      await use(problems);

      const violations = await page
        .evaluate(() => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? [])
        .catch(() => [] as string[]);
      expect(violations, 'securitypolicyviolation events').toEqual([]);
      expect(problems, 'console errors, page errors and off-origin requests').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
