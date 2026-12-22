import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { mockCloud } from './cloud-fixture';
import { demoWorkspace } from '../../src/lib/business';
import sources from '../../src/lib/source-catalogue.json';

test('reviewer facts, all 22 documents and redacted PDF/CSV downloads are accessible', async ({
  page,
  request,
}) => {
  await page.goto('/reviewer');
  await expect(
    page.getByRole('region', { name: 'Financial figures and definitions' }),
  ).toContainText('UGX 30,637,920');
  await expect(
    page.getByRole('region', { name: 'Financial figures and definitions' }),
  ).toContainText('UGX 55,008,720');
  const table = page.getByRole('region', { name: 'Invoice and quotation register' });
  await expect(table.locator('tbody tr')).toHaveCount(22);
  await page.getByRole('combobox', { name: 'Document type', exact: true }).selectOption('invoice');
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await page.getByRole('button', { name: 'View I-ITZ-2026-001', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Reviewer document details' })).toContainText(
    'Kiosk fabrication',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  const single = await request.get('/api/reviewer-documents/i-itz-2026-001');
  expect(single.status()).toBe(200);
  expect((await single.body()).subarray(0, 5).toString()).toBe('%PDF-');
  const pack = await request.get('/api/reviewer-documents/all');
  expect(pack.status()).toBe(200);
  await (
    await import('node:fs/promises')
  ).writeFile('test-results/reviewer-complete-pack.pdf', await pack.body());
  expect((await request.get('/api/reviewer-documents/not-a-document')).status()).toBe(404);
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download register CSV' }).click();
  const download = await event;
  expect(
    (await readFile((await download.path())!, 'utf8')).split('\n').length,
  ).toBeGreaterThanOrEqual(23);
  for (const url of [
    '/api/source-materials/source-010/preview',
    '/api/source-materials/source-046/preview',
  ])
    expect((await request.get(url)).status()).toBe(401);
  await page.getByRole('combobox', { name: 'Document type', exact: true }).selectOption('all');
  await page.screenshot({ path: 'test-results/reviewer-brand-desktop.png', fullPage: true });
});
test('public gallery uses every approved photograph and the shared brand reaches the workspace', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.site-archive-tile')).toHaveCount(8);
  await page.getByRole('button', { name: 'View all photographs' }).click();
  await expect(page.locator('.site-archive-tile')).toHaveCount(22);
  await page.locator('.site-archive-photo img').evaluateAll(async (images) => {
    await Promise.all(
      images.map(async (image) => {
        const img = image as HTMLImageElement;
        img.loading = 'eager';
        await img.decode();
      }),
    );
  });
  await page.locator('.site-archive-tile').first().click();
  await expect(page.getByRole('dialog', { name: 'Workshop photograph' })).toBeVisible();
  await page.keyboard.press('Escape');
  expect(
    await page.locator('.site-hero').evaluate((e) => getComputedStyle(e).backgroundColor),
  ).toBe('rgb(1, 10, 69)');
  await page.screenshot({ path: 'test-results/home-brand-desktop.png', fullPage: true });
  await page.route('**/api/auth/profile', (r) =>
    r.fulfill({
      json: { email: 'admin@example.test', role: 'business_admin', displayName: 'Brand review' },
    }),
  );
  await mockCloud(page, demoWorkspace());
  await page.route('**/api/source-materials', (r) =>
    r.fulfill({ json: { sources, projects: [] } }),
  );
  await page.route('**/api/source-materials/*/preview', async (r) => {
    const image = await readFile('public/brand/logo/helmet.webp');
    await r.fulfill({ contentType: 'image/webp', body: image });
  });
  await page.goto('/admin');
  await expect(page.locator('.sidebar .brand-helmet')).toBeVisible();
  expect(await page.locator('.sidebar').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(
    'rgb(1, 10, 69)',
  );
  await page.screenshot({ path: 'test-results/workspace-brand-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Source library', exact: true }).click();
  await page.getByRole('button', { name: 'Images & video', exact: true }).click();
  await expect(page.locator('.source-preview')).toHaveCount(36);
  await expect(page.locator('.source-video')).toHaveCount(1);
  await page.getByRole('button', { name: 'Brand assets', exact: true }).click();
  await expect(page.locator('.brand-asset-preview')).toHaveCount(13);
  await page.screenshot({ path: 'test-results/brand-library-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Invoices & quotations', exact: true }).click();
  await expect(page.locator('.workspace-document-register .source-card')).toHaveCount(
    demoWorkspace().documents.length,
  );
  for (const width of [320, 375, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
      .toBe(true);
    if (width >= 761)
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              document.querySelector('.main-shell')!.getBoundingClientRect().left >=
              document.querySelector('.sidebar')!.getBoundingClientRect().right - 1,
          ),
        )
        .toBe(true);
  }
  await page.setViewportSize({ width: 375, height: 900 });
  await page.screenshot({ path: 'test-results/workspace-brand-mobile.png', fullPage: true });
});
