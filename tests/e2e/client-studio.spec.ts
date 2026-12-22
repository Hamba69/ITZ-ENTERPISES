import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { mockCloud } from './cloud-fixture';
import { emptyWorkspace, newDocument, today } from '../../src/lib/business';

async function admin(page: import('@playwright/test').Page) {
  await page.route('**/api/auth/profile', (r) =>
    r.fulfill({
      json: {
        email: 'admin@example.test',
        role: 'business_admin',
        displayName: 'Test administrator',
      },
    }),
  );
}
test('requested profiles persist once, open a dossier and preselect a private design recipient', async ({
  page,
}) => {
  await admin(page);
  const cloud = await mockCloud(page);
  await page.route(/\/api\/client-lab(?:\?.*)?$/, (r) =>
    r.fulfill({ json: { labs: [], submissions: [], revisions: [] } }),
  );
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Clients', exact: true }).click();
  await page.getByRole('button', { name: 'Add all listed profiles', exact: true }).click();
  await expect(page.locator('.client-card')).toHaveCount(2);
  expect(cloud.read().clients.map((c) => c.name)).toEqual(['All fix', 'Mr Jesse']);
  await page.reload();
  await page.getByRole('button', { name: 'Clients', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Add all listed profiles', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Mr Jesse', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('Contact details have not been supplied.');
  await page.getByRole('button', { name: 'Create a design space', exact: true }).click();
  await expect(page.getByLabel('Client / intended recipient', { exact: true })).toHaveValue(
    'Mr Jesse',
  );
  await page.screenshot({ path: 'test-results/profile-design-handoff.png', fullPage: true });
});
test('failed client setup does not show unsaved profiles as saved', async ({ page }) => {
  await admin(page);
  await mockCloud(page);
  await page.route('**/api/workspace', async (r) =>
    r.request().method() === 'GET'
      ? r.fulfill({ json: { data: emptyWorkspace(), version: 1 } })
      : r.fulfill({ status: 409, json: { error: 'Workspace changed on another device.' } }),
  );
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Clients', exact: true }).click();
  await page.getByRole('button', { name: 'Add All fix', exact: true }).click();
  await expect(page.getByText('Profiles were not saved.', { exact: false })).toBeVisible();
  await expect(page.locator('.client-card')).toHaveCount(0);
});
test('admin reports stay scoped by client ID and download financial and work records', async ({
  page,
}) => {
  await admin(page);
  const w = emptyWorkspace();
  const a = { id: 'client-a', name: 'All fix', email: '', phone: '', address: '', tin: '' },
    b = { ...a, id: 'client-b', name: 'Other client' };
  w.clients = [a, b];
  for (const client of [a, b]) {
    const d = newDocument(w);
    d.client = client;
    d.id = client.id;
    d.number = `I-${client.id}`;
    d.status = 'issued';
    d.items = [
      {
        id: 'item',
        description: client === a ? 'Steel entrance gate' : 'PRIVATE OTHER WORK',
        measurement: '3600 x 2100 mm',
        quantity: 1,
        unit: 'pcs',
        price: 1000,
      },
    ];
    d.payments = [
      {
        id: 'p',
        date: today(),
        amount: 300,
        method: 'Cash',
        reference: client === a ? 'AF-1' : 'PRIVATE-OTHER-PAYMENT',
      },
    ];
    w.documents.push(d);
  }
  await mockCloud(page, w);
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Reports', exact: true }).click();
  await page.getByLabel('Report client', { exact: true }).selectOption(a.id);
  await expect(page.locator('.stats-grid')).toContainText('700');
  for (const name of ['Export payments CSV', 'Export work CSV', 'Download report PDF']) {
    const event = page.waitForEvent('download');
    await page.getByRole('button', { name, exact: true }).click();
    const d = await event;
    const bytes = await readFile((await d.path())!);
    expect(bytes.toString()).not.toContain('PRIVATE-OTHER');
    expect(bytes.toString()).not.toContain('PRIVATE OTHER');
    if (name.endsWith('PDF')) {
      expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
      await d.saveAs('test-results/admin-work-payment-report.pdf');
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.report-filters')).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/reports-mobile.png', fullPage: true });
});
test('client report and 3D layout exports work on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/c/fixture');
  for (const name of [
    'Download work report PDF',
    'Download payment report PDF',
    'Export payments CSV',
  ]) {
    const event = page.waitForEvent('download');
    await page.getByRole('button', { name, exact: true }).click();
    const download = await event;
    expect(download.suggestedFilename()).toMatch(/\.(pdf|csv)$/);
  }
  await page.goto('/lab/fixture');
  await page.getByLabel('Rotate 3D model').focus();
  await page.getByLabel('Rotate 3D model').press('ArrowRight');
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Plan', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByRole('button', { name: '3D', exact: true }).click();
  for (const [name, extension] of [
    ['Drawing SVG', '.svg'],
    ['3D model OBJ', '.obj'],
    ['Design PDF', '.pdf'],
  ]) {
    const event = page.waitForEvent('download');
    await page.getByRole('button', { name, exact: true }).click();
    const download = await event;
    expect(download.suggestedFilename()).toContain(extension);
    await download.saveAs(`test-results/metalwork-concept${extension}`);
  }
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/metalwork-mobile.png', fullPage: true });
});
