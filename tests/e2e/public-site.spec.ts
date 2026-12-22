import { test, expect } from '@playwright/test';
import { mockCloud } from './cloud-fixture';
import { readFile } from 'node:fs/promises';

test('public website and reviewer show curated work without private source records', async ({
  page,
  request,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('You imagine it.');
  await expect(page.locator('.site-project')).toHaveCount(6);
  await page.locator('#work').getByRole('button', { name: 'Canopies', exact: true }).click();
  await expect(page.locator('.site-project')).toHaveCount(1);
  await expect(
    page.locator('#work').getByRole('button', { name: 'Canopies', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'All work', exact: true }).click();
  await expect(page.locator('.site-project')).toHaveCount(6);
  await page.goto('/reviewer');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Real craft.');
  await expect(page.locator('#evidence .site-evidence')).toHaveCount(5);
  await expect(page.locator('#evidence')).toContainText('Completed · Paid');
  await expect(page.locator('body')).not.toContainText('Geoffrey');
  await expect(page.locator('body')).not.toContainText('Reconciliation needed');
  for (const path of [
    '/api/source-materials',
    '/api/source-materials/source-001',
    '/api/attachments?document=other',
  ])
    expect((await request.get(path)).status()).toBe(401);
  for (const path of [
    '/631801801UBH314C.pdf',
    '/source-materials/631801801UBH314C.pdf',
    '/Can-tin%20.pdf',
  ])
    expect((await request.get(path)).status()).toBe(404);
});
test('public pages reflow from mobile to tablet and mobile navigation works', async ({ page }) => {
  for (const width of [320, 375, 768, 1024]) {
    await page.setViewportSize({ width, height: 850 });
    for (const path of ['/', '/reviewer']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
  }
  await page.goto('/');
  await page.setViewportSize({ width: 375, height: 850 });
  await page.getByRole('button', { name: 'Open menu' }).click();
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible();
  await page.getByRole('navigation').getByRole('link', { name: 'Investor overview' }).click();
  await expect(page).toHaveURL(/\/reviewer$/);
  await page.screenshot({ path: 'test-results/reviewer-mobile.png', fullPage: true });
  await page.goto('/');
  await page.screenshot({ path: 'test-results/home-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.screenshot({ path: 'test-results/home-desktop.png', fullPage: true });
  await page.goto('/reviewer');
  await page.screenshot({ path: 'test-results/reviewer-desktop.png', fullPage: true });
});
test('admin route retains sign-in and callbacks return to the admin workspace', async ({
  page,
  request,
}) => {
  await page.goto('/admin');
  await expect(page.getByRole('heading', { name: 'Sign in to ITZ Studio' })).toBeVisible();
  const callback = await request.get('/auth/callback', { maxRedirects: 0 });
  expect(callback.headers().location).toContain('/admin?auth_error=link_expired');
});
test('client uploads preserve pending evidence and admin reviews do not record payments', async ({
  page,
}) => {
  const attachments: any[] = [];
  await page.route('**/api/attachments?*', (r) => r.fulfill({ json: { attachments } }));
  await page.route('**/api/attachments', async (r) => {
    expect(r.request().headers()['x-client-token']).toBe('f'.repeat(43));
    attachments.push({
      id: '10000000-0000-4000-8000-000000000001',
      filename: 'proof.pdf',
      bytes: 30,
      mime: 'application/pdf',
      kind: 'payment_proof',
      visibility: 'client',
      uploaded_by: 'client',
      status: 'pending',
      review_note: '',
      created_at: '2026-12-22T09:00:00Z',
      reviewed_at: null,
    });
    await r.fulfill({ status: 201, json: { ok: true } });
  });
  await page.goto('/c/fixture');
  const section = page.getByRole('region', { name: 'Supporting documents' });
  await expect(section).toContainText('No supporting documents yet');
  await section.locator('input[type=file]').setInputFiles({
    name: 'proof.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7\nA test receipt document'),
  });
  await section.getByRole('button', { name: 'Upload document', exact: true }).click();
  await expect(section).toContainText('awaiting review');
  await expect(section).toContainText('invoice balance has not changed');
  await expect(section).toContainText('proof.pdf');
});

test('private source register exports completion evidence and posts a paid job only once', async ({
  page,
}) => {
  await page.route('**/api/auth/profile', (r) =>
    r.fulfill({
      json: {
        email: 'admin@example.test',
        role: 'business_admin',
        displayName: 'Test administrator',
      },
    }),
  );
  const cloud = await mockCloud(page);
  await page.route('**/api/source-materials', (r) =>
    r.fulfill({
      json: {
        sources: [
          {
            id: 'source-008',
            filename: 'Storage compartments.pdf',
            title: 'Storage quotation',
            summary: 'Original quotation retained.',
            kind: 'pdf',
            category: 'Quotation',
            bytes: 21074,
            publicDerivative: null,
            pages: 1,
          },
        ],
        projects: [
          {
            id: 'storage',
            title: 'Storage compartments',
            client: 'Test client',
            location: 'Matuga',
            source: 'source-008',
            reference: 'Q-ITZ-2026-014',
            quotationDate: '2026-12-14',
            quotedAmount: 1373000,
            scope: 'Steel and timber storage with labour and transport.',
            notes: 'Owner confirmed.',
            paymentDate: '2026-12-17',
          },
        ],
      },
    }),
  );
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Source library', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Completed & paid projects' })).toBeVisible();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Completion & payment PDF' }).click();
  const file = await download;
  expect((await readFile((await file.path())!)).subarray(0, 5).toString()).toBe('%PDF-');
  await page.getByRole('button', { name: 'Post paid invoice to workspace' }).click();
  await expect(page.getByRole('button', { name: 'Posted to workspace' })).toBeDisabled();
  expect(cloud.read().documents).toHaveLength(1);
  expect(cloud.read().documents[0].payments[0].date).toBe('2026-12-17');
  await page.setViewportSize({ width: 375, height: 850 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true);
  await page.screenshot({ path: 'test-results/source-library-mobile.png', fullPage: true });
});

test('material theme persists and archive photographs support keyboard navigation', async ({ page }) => {
  await page.goto('/');
  const theme = page.getByLabel('Colour theme');
  for (const choice of ['forge', 'cobalt', 'patina']) {
    await theme.selectOption(choice);
    await expect(page.locator('html')).toHaveAttribute('data-material-theme', choice);
  }
  await page.reload();
  await expect(theme).toHaveValue('patina');
  const first = page.locator('.site-archive-tile').first();
  await first.click();
  const dialog = page.getByRole('dialog', { name: 'Workshop photograph' });
  await expect(dialog).toBeVisible();
  const caption = dialog.locator('.site-photo-controls p');
  const before = await caption.innerText();
  await page.keyboard.press('ArrowRight');
  await expect(caption).not.toHaveText(before);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(first).toBeFocused();
});

test('reviewer states owner figures directly and keeps records separate', async ({ page }) => {
  await page.goto('/reviewer');
  const metrics = page.getByLabel('Business facts and figures');
  await expect(metrics).toContainText('UGX 100m');
  await expect(metrics).toContainText('85%');
  await expect(metrics).toContainText('UGX 15,199,720');
  await expect(metrics).not.toContainText(/at least|minimum/i);
  await expect(page.locator('.site-archive-note').first()).toContainText(
    'The five documented completed jobs total UGX 30,637,920.',
  );
  await expect(page.locator('.site-archive-note').first()).toContainText(
    'The three workspace invoices record UGX 15,199,720 in payments.',
  );
  await expect(page.locator('.site-archive-note').first()).not.toContainText(
    /at least|minimum|varies/i,
  );
  await expect(page.getByRole('region', { name: 'Financial figures and definitions' })).toContainText('UGX 30,637,920');
  await expect(page.getByRole('region', { name: 'Financial figures and definitions' })).toContainText('UGX 55,008,720');
});

test('reviewer cards, notes and controls remain legible across themes and screen sizes', async ({ page }) => {
  const luminance = (colour: string) => {
    const components = colour.match(/[\d.]+/g)!.slice(0, 3).map(Number).map((v) => {
      const n = v / 255;
      return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
    });
    return components[0] * 0.2126 + components[1] * 0.7152 + components[2] * 0.0722;
  };
  for (const width of [375, 1365]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/reviewer');
    if (width < 900) await page.getByRole('button', { name: 'Open menu' }).click();
    for (const theme of ['forge', 'cobalt', 'patina']) {
      await page.getByLabel('Colour theme').selectOption(theme);
      for (const selector of ['.site-evidence h3', '.site-evidence p', '.site-evidence-amount', '.site-note', '.site-register-controls input']) {
        const colours = await page.locator(selector).first().evaluate((el, selector) => {
          const style = getComputedStyle(el);
          const surface = selector === '.site-evidence h3' || selector === '.site-evidence p' || selector === '.site-evidence-amount'
            ? el.closest('.site-evidence')!
            : el;
          return { foreground: style.color, background: getComputedStyle(surface).backgroundColor };
        }, selector);
        const a = luminance(colours.foreground), b = luminance(colours.background);
        expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), `${theme} ${width} ${selector}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  }
});
