import { test, expect, type Locator } from '@playwright/test';
import { demoWorkspace } from '../../src/lib/business';
import { mockCloud } from './cloud-fixture';

async function expectTextContrast(text: Locator, surface: Locator) {
  const foreground = await text.evaluate((el) => getComputedStyle(el).color);
  const background = await surface.evaluate((el) => getComputedStyle(el).backgroundColor);
  const luminance = (colour: string) => {
    const values = colour.match(/[\d.]+/g)!.slice(0, 3).map(Number).map((n) => {
      const value = n / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * values[0] + 0.7152 * values[1] + 0.0722 * values[2];
  };
  const a = luminance(foreground), b = luminance(background);
  expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
}

test('client document controls and supporting text remain legible', async ({ page }) => {
  await page.route('**/api/attachments?*', (route) => route.fulfill({ json: { attachments: [] } }));
  await page.goto('/c/fixture');
  const button = page.getByRole('button', { name: 'Download PDF', exact: true });
  await expect(button).toBeVisible();
  await expectTextContrast(button, button);
  await expectTextContrast(page.locator('.document .doc-label').first(), page.locator('.document').first());
  await expectTextContrast(page.locator('.attachment-form small'), page.locator('.attachment-panel'));
});

test('workspace navigation and secondary labels remain legible with sample data', async ({ page }) => {
  await page.route('**/api/auth/profile', (route) => route.fulfill({ json: {
    email: 'sample@example.test', role: 'business_admin', displayName: 'Sample administrator',
  } }));
  await mockCloud(page, demoWorkspace());
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Good work. Clear numbers.' })).toBeVisible();
  await expectTextContrast(page.locator('.breadcrumb > span').first(), page.locator('.topbar'));
  await expectTextContrast(page.locator('.quick-action small').first(), page.locator('.quick-panel'));
  await page.getByRole('button', { name: 'Invoices', exact: true }).click();
  const inactiveTab = page.locator('.filter-tabs button:not(.active)').first();
  await expectTextContrast(inactiveTab, page.locator('.panel').first());
  await page.getByRole('button', { name: 'Clients', exact: true }).click();
  await expectTextContrast(page.locator('.client-card p').first(), page.locator('.panel').first());
});
