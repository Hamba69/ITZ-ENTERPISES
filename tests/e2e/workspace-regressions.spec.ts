import { test, expect } from '@playwright/test';
import { auditDocumentChange, demoWorkspace } from '../../src/lib/business';
import { mockCloud } from './cloud-fixture';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/profile', (r) =>
    r.fulfill({
      json: { email: 'admin@example.test', role: 'business_admin', displayName: 'Test admin' },
    }),
  );
  await page.route('**/api/attachments?*', (r) => r.fulfill({ json: { attachments: [] } }));
});

test('every studio section reflows and remains usable with mobile navigation', async ({ page }) => {
  await mockCloud(page, demoWorkspace());
  await page.route('**/api/source-materials', (r) =>
    r.fulfill({ json: { sources: [], projects: [] } }),
  );
  await page.route(/\/api\/client-lab(?:\?.*)?$/, (r) =>
    r.fulfill({ json: { labs: [], submissions: [], revisions: [] } }),
  );
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/admin');
  await expect(page.locator('.main-content h1')).toBeVisible();
  for (const width of [320, 768, 1280, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const section of [
      'Overview',
      'Invoices',
      'Quotations',
      'Clients',
      'Item library',
      'Expenses',
      'Reports',
      'Source library',
      'Templates',
      'Client Lab',
      'Settings',
    ]) {
      if (width <= 760) {
        await expect(page.getByRole('navigation', { name: 'Workspace navigation' })).toBeHidden();
        await page.getByRole('button', { name: 'Open navigation' }).click();
      }
      await page.getByRole('button', { name: section, exact: true }).click();
      await expect(page.locator('.main-content')).toBeVisible();
      if (section === 'Overview')
        await page.getByText('View exact figures', { exact: true }).click();
      await expect
        .poll(
          () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          `${section} at ${width}px`,
        )
        .toBe(true);
      if (section === 'Overview' && (width === 320 || width === 1280)) {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        await page.screenshot({ path: `test-results/qa-overview-${width}.png`, fullPage: true });
      }
    }
  }
  expect(errors).toEqual([]);
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await page.setViewportSize({ width: 320, height: 568 });
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('button', { name: 'Workspace guide' }).click();
  await expect(
    page.getByRole('dialog', { name: 'A little guide to your workspace' }),
  ).toBeVisible();
});

for (const kind of ['invoice', 'quotation'] as const) {
  test(`${kind} copying starts a new audit history and preserves the original`, async ({
    page,
  }) => {
    const workspace = demoWorkspace();
    const original = workspace.documents.find((d) => d.kind === kind && d.status === 'issued')!;
    const revised = auditDocumentChange(
      original,
      { ...original, project: 'Revised original' },
      'Test admin',
    );
    workspace.documents = workspace.documents.map((d) => (d.id === original.id ? revised : d));
    const cloud = await mockCloud(page, workspace);
    await page.goto('/admin');
    await page
      .getByRole('button', { name: kind === 'invoice' ? 'Invoices' : 'Quotations', exact: true })
      .click();
    await page.getByRole('button', { name: original.number, exact: true }).click();
    await page
      .getByRole('button', {
        name: kind === 'invoice' ? 'Duplicate' : 'Convert to invoice',
        exact: true,
      })
      .click();
    await page.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(page.locator('.toast')).toContainText('Saved to the shared cloud');
    const copy = cloud.read().documents[0];
    expect(copy.id).not.toBe(original.id);
    expect(copy.number).not.toBe(original.number);
    expect(copy.kind).toBe('invoice');
    expect(copy.status).toBe('draft');
    expect(copy.payments).toEqual([]);
    expect(copy.auditTrail).toEqual([]);
    expect(cloud.read().documents.find((d) => d.id === original.id)).toEqual(revised);
  });
}

for (const kind of ['company', 'client', 'payment'] as const) {
  test(`${kind} fields stay locked during a save and recover after failure`, async ({ page }) => {
    const workspace = demoWorkspace();
    await mockCloud(page, workspace);
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    let started = false;
    await page.route('**/api/workspace', async (r) => {
      if (r.request().method() === 'GET')
        return r.fulfill({ json: { data: workspace, version: 1 } });
      started = true;
      await pending;
      await r.fulfill({ status: 503, json: { error: 'Temporary save failure.' } });
    });
    await page.goto('/admin');
    const label =
      kind === 'company'
        ? 'Registered business name'
        : kind === 'client'
          ? 'Client / business name'
          : 'Reference';
    const save =
      kind === 'company'
        ? 'Save business details'
        : kind === 'client'
          ? 'Save client'
          : 'Save payment';
    await page
      .getByRole('button', {
        name: kind === 'company' ? 'Settings' : kind === 'client' ? 'Clients' : 'Invoices',
        exact: true,
      })
      .click();
    if (kind === 'client')
      await page.getByRole('button', { name: 'Add client', exact: true }).click();
    if (kind === 'payment') {
      await page.getByRole('button', { name: /^I-ITZ-.*001$/ }).click();
      await page.getByRole('button', { name: 'Record payment', exact: true }).click();
    }
    await page.getByLabel(label, { exact: true }).fill('Retain this entry');
    await page.getByRole('button', { name: save, exact: true }).click();
    await expect.poll(() => started).toBe(true);
    try {
      await expect(page.getByLabel(label, { exact: true })).toBeDisabled();
      if (kind !== 'company') {
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeVisible();
      }
    } finally {
      release();
    }
    await expect(page.locator('.toast-error')).toContainText('Temporary save failure.');
    await expect(page.getByLabel(label, { exact: true })).toBeEnabled();
    await expect(page.getByLabel(label, { exact: true })).toHaveValue('Retain this entry');
  });
}

test('the new invoice shortcut confirms before discarding unsaved settings', async ({ page }) => {
  await mockCloud(page, demoWorkspace());
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Registered business name').fill('Keep this company draft');
  let confirmations = 0;
  page.on('dialog', async (dialog) => {
    confirmations++;
    await dialog.dismiss();
  });
  await page.getByRole('button', { name: 'New invoice', exact: true }).click();
  expect(confirmations).toBe(1);
  await expect(page.getByLabel('Registered business name')).toHaveValue('Keep this company draft');
});

test('document save locks editing and navigation, then restores the draft on failure', async ({
  page,
}) => {
  const workspace = demoWorkspace();
  await mockCloud(page, workspace);
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started = false;
  await page.route('**/api/workspace', async (r) => {
    if (r.request().method() === 'GET') return r.fulfill({ json: { data: workspace, version: 1 } });
    started = true;
    await pending;
    await r.fulfill({ status: 503, json: { error: 'Save temporarily unavailable.' } });
  });
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Invoices', exact: true }).click();
  await page.getByRole('button', { name: /^Edit I-ITZ-.*001$/ }).click();
  await page.getByLabel('Project / reference').fill('Keep this draft');
  await page.getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect.poll(() => started).toBe(true);
  try {
    await expect(page.getByLabel('Project / reference')).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeDisabled();
    await expect(page.locator('.sidebar')).toHaveAttribute('inert', '');
  } finally {
    release();
  }
  await expect(page.locator('.toast-error')).toContainText('Save temporarily unavailable.');
  await expect(page.getByLabel('Project / reference')).toBeEnabled();
  await expect(page.getByLabel('Project / reference')).toHaveValue('Keep this draft');
});

test('settings, record and payment drafts prevent accidental page unload', async ({ page }) => {
  await mockCloud(page, demoWorkspace());
  await page.goto('/admin');
  const protectedFromUnload = () =>
    page.evaluate(() => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Registered business name').fill('Unsaved workshop name');
  expect(await protectedFromUnload()).toBe(true);
  await page.getByRole('button', { name: 'Save business details', exact: true }).click();
  await expect(page.locator('.toast')).toContainText('Saved to the shared cloud');
  expect(await protectedFromUnload()).toBe(false);
  await page.getByRole('button', { name: 'Clients', exact: true }).click();
  await page.getByRole('button', { name: 'Add client', exact: true }).click();
  await page.getByLabel('Client / business name').fill('Unsaved client');
  expect(await protectedFromUnload()).toBe(true);
  await page.getByRole('button', { name: 'Close dialog' }).click();
  expect(await protectedFromUnload()).toBe(false);
  await page.getByRole('button', { name: 'Invoices', exact: true }).click();
  await page.getByRole('button', { name: /^I-ITZ-.*001$/ }).click();
  await page.getByRole('button', { name: 'Record payment', exact: true }).click();
  expect(await protectedFromUnload()).toBe(true);
});

test('wide dialog interior space does not dismiss the preview, but backdrop and Escape do', async ({
  page,
}) => {
  await mockCloud(page, demoWorkspace());
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Invoices', exact: true }).click();
  await page.getByRole('button', { name: /^Edit I-ITZ-.*001$/ }).click();
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Document preview' });
  // The wide dialog's border itself is inside the dialog, not the backdrop.
  const box = (await dialog.boundingBox())!;
  await page.mouse.click(box.x + 1, box.y + box.height / 2);
  await expect(dialog).toBeVisible();
  await page.mouse.click(1, 1);
  await expect(dialog).toHaveCount(0);
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});
