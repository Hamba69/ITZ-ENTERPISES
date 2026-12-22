import { test, expect, type Browser, type BrowserContext } from '@playwright/test';
import { demoWorkspace, emptyWorkspace, type Workspace } from '../../src/lib/business';
import { newLabDesign, type LabRecord, type LabSubmission } from '../../src/lib/client-lab';

test('conditional refresh never bypasses administrator authentication', async ({ request }) => {
  for (const endpoint of ['/api/workspace', '/api/client-links', '/api/client-lab']) {
    const response = await request.get(endpoint, { headers: { 'If-None-Match': '"workspace-1"' } });
    expect(response.status()).toBe(401);
    expect(response.headers()['cache-control']).toContain('no-store');
  }
});

async function sharedDevices(browser: Browser, initial: Workspace = emptyWorkspace()) {
  let data = structuredClone(initial),
    version = 1,
    notModified = 0;
  const contexts: BrowserContext[] = [];
  for (const role of ['business_admin', 'technical_admin']) {
    const context = await browser.newContext();
    contexts.push(context);
    await context.route('**/api/auth/profile', (route) =>
      route.fulfill({ json: { email: `${role}@example.test`, role, displayName: role } }),
    );
    await context.route('**/api/client-links', (route) =>
      route.fulfill({ json: { links: [], comments: [], galleries: [], media: [] } }),
    );
    await context.route('**/api/workspace', (route) => {
      const tag = `"workspace-${version}"`;
      if (route.request().method() === 'GET') {
        if (route.request().headers()['if-none-match'] === tag) {
          notModified++;
          return route.fulfill({ status: 304, headers: { etag: tag } });
        }
        return route.fulfill({ json: { data, version }, headers: { etag: tag } });
      }
      const b = route.request().postDataJSON();
      if (b.version !== version)
        return route.fulfill({
          status: 409,
          json: { error: 'Workspace changed on another device. Reload before saving.' },
        });
      data = b.data;
      version++;
      return route.fulfill({ json: { version } });
    });
  }
  const pages = await Promise.all(
    contexts.map(async (c) => {
      const p = await c.newPage();
      await p.goto('/admin');
      await expect(p.locator('.storage-state')).toContainText('Cloud connected');
      return p;
    }),
  );
  return {
    contexts,
    pages,
    read: () => data,
    change: (next: Workspace) => {
      data = next;
      version++;
    },
    notModified: () => notModified,
    close: async () => {
      await Promise.all(contexts.map((c) => c.close()));
    },
  };
}

test('two admin devices receive new records without reload and reconnect to the same history', async ({
  browser,
}) => {
  const devices = await sharedDevices(browser);
  const [a, b] = devices.pages;
  try {
    await a.getByRole('button', { name: 'Clients', exact: true }).click();
    await b.getByRole('button', { name: 'Clients', exact: true }).click();
    await a.getByRole('button', { name: 'Add client', exact: true }).click();
    await a.getByLabel('Client / business name').fill('Shared across devices');
    await a.getByRole('button', { name: 'Save client', exact: true }).click();
    await expect(
      b.getByRole('heading', { name: 'Shared across devices', exact: true }),
    ).toBeVisible({ timeout: 10000 });
    await expect.poll(devices.notModified, { timeout: 10000 }).toBeGreaterThan(0);
    await devices.contexts[1].setOffline(true);
    await expect(b.locator('.shared-sync-banner')).toContainText('Offline');
    const history = demoWorkspace();
    history.clients = devices.read().clients;
    history.documents[0].project = 'Historical shared invoice';
    devices.change(history);
    await devices.contexts[1].setOffline(false);
    await b.getByRole('button', { name: 'Invoices', exact: true }).click();
    await expect(b.locator('table')).toContainText('Historical shared invoice', { timeout: 10000 });
    await b.getByRole('button', { name: 'Quotations', exact: true }).click();
    await expect(b.locator('table')).toContainText(
      history.documents.find((d) => d.kind === 'quotation')!.number,
    );
    await b.getByRole('button', { name: 'Item library', exact: true }).click();
    await expect(b.locator('main')).toContainText(history.products[0].name);
    await b.getByRole('button', { name: 'Expenses', exact: true }).click();
    await expect(b.locator('main')).toContainText(history.expenses[0].description);
  } finally {
    await devices.close();
  }
});

test('remote saves preserve an open client form and reject a stale overwrite', async ({
  browser,
}) => {
  const devices = await sharedDevices(browser);
  const [a, b] = devices.pages;
  try {
    await b.getByRole('button', { name: 'Clients', exact: true }).click();
    await b.getByRole('button', { name: 'Add client', exact: true }).click();
    await b.getByLabel('Client / business name').fill('Unsent client on device B');
    await a.getByRole('button', { name: 'Clients', exact: true }).click();
    await a.getByRole('button', { name: 'Add client', exact: true }).click();
    await a.getByLabel('Client / business name').fill('Saved on device A');
    await a.getByRole('button', { name: 'Save client', exact: true }).click();
    await expect(b.locator('.shared-sync-banner')).toContainText('Your open form is preserved', {
      timeout: 10000,
    });
    await expect(b.getByLabel('Client / business name')).toHaveValue('Unsent client on device B');
    await b.getByRole('button', { name: 'Save client', exact: true }).click();
    await expect(b.locator('dialog .error')).toContainText('Could not save');
    expect(devices.read().clients.map((c) => c.name)).toEqual(['Saved on device A']);
    await b.getByRole('button', { name: 'Close dialog' }).click();
    await expect(b.getByRole('heading', { name: 'Saved on device A', exact: true })).toBeVisible();
  } finally {
    await devices.close();
  }
});

test('business settings keep unsaved input when the other administrator saves', async ({
  browser,
}) => {
  const devices = await sharedDevices(browser);
  const [, b] = devices.pages;
  try {
    await b.getByRole('button', { name: 'Settings', exact: true }).click();
    await b.getByLabel('Registered business name').fill('My unsent company edit');
    const latest = structuredClone(devices.read());
    latest.company.phone = 'REMOTE PHONE';
    devices.change(latest);
    await expect(b.locator('.shared-sync-banner')).toContainText('Your open form is preserved', {
      timeout: 10000,
    });
    await expect(b.getByLabel('Registered business name')).toHaveValue('My unsent company edit');
    await b.getByRole('button', { name: 'Save business details', exact: true }).click();
    await expect(b.locator('.settings-form .error')).toContainText('Could not save');
    expect(devices.read().company.phone).toBe('REMOTE PHONE');
    b.on('dialog', (dialog) => dialog.accept());
    await b.getByRole('button', { name: 'Refresh cloud workspace', exact: true }).click();
    await expect(b.getByLabel('Business phone')).toHaveValue('REMOTE PHONE');
  } finally {
    await devices.close();
  }
});

test('Lab submissions refresh while a local draft is kept and remote revisions require reload', async ({
  browser,
}) => {
  const devices = await sharedDevices(browser);
  const [, b] = devices.pages;
  const design = newLabDesign();
  let lab: LabRecord = {
    id: '00000000-0000-4000-8000-000000000010',
    recipient_name: 'Shared client',
    draft: design,
    published: design,
    version: 1,
    revision: 1,
    raw_token: null,
    expires_at: null,
    revoked_at: null,
    archived_at: null,
    internal_notes: '',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
  const submissions: LabSubmission[] = [];
  try {
    await devices.contexts[1].route(/\/api\/client-lab(?:\?.*)?$/, (route) => {
      if (route.request().method() === 'GET')
        return route.fulfill({
          json: { labs: [lab], selected: lab, submissions, revisions: [] },
          headers: { etag: `"lab-${lab.version}-${submissions.length}"` },
        });
      return route.fulfill({
        status: 409,
        json: { error: 'This design changed on another device. Your draft is still here.' },
      });
    });
    await b.getByRole('button', { name: 'Client Lab', exact: true }).click();
    await b.locator('.lab-project-card').click();
    await b.getByLabel('Design title', { exact: true }).fill('My unsaved Lab title');
    lab = { ...lab, version: 2, draft: { ...design, title: 'Saved by the other administrator' } };
    submissions.push({
      id: '00000000-0000-4000-8000-000000000020',
      lab_id: lab.id,
      revision: 1,
      baseline: design,
      spec: { ...design.spec, finish: 'bronze' },
      name: 'Visitor',
      option_name: 'Fresh client idea',
      message: 'Keep the local draft.',
      status: 'new',
      review_note: '',
      created_at: new Date().toISOString(),
    });
    await expect(b.getByRole('heading', { name: 'Fresh client idea', exact: true })).toBeVisible({
      timeout: 10000,
    });
    await expect(b.getByLabel('Design title', { exact: true })).toHaveValue('My unsaved Lab title');
    await expect(
      b.getByText('Another administrator updated this design.', { exact: false }),
    ).toBeVisible();
    await b.getByRole('button', { name: 'Save draft', exact: true }).click();
    await expect(b.locator('.lab-alert').first()).toContainText('changed on another device');
    await expect(b.getByLabel('Design title', { exact: true })).toHaveValue('My unsaved Lab title');
    b.on('dialog', (dialog) => dialog.accept());
    await b.getByRole('button', { name: 'Reload saved version', exact: true }).click();
    await expect(b.getByLabel('Design title', { exact: true })).toHaveValue(
      'Saved by the other administrator',
    );
  } finally {
    await devices.close();
  }
});

test('client link read actions refresh shared comments without passing a result as a fetch signal', async ({
  browser,
}) => {
  const initial = demoWorkspace();
  const devices = await sharedDevices(browser, initial);
  const [a] = devices.pages;
  let gets = 0,
    reads = 0;
  const doc = initial.documents[0];
  try {
    await devices.contexts[0].route('**/api/client-links', (route) => {
      if (route.request().method() === 'POST') {
        reads++;
        return route.fulfill({ json: { ok: true } });
      }
      gets++;
      return route.fulfill({
        json: {
          links: [
            {
              id: '00000000-0000-4000-8000-000000000020',
              document_id: doc.id,
              raw_token: 'a'.repeat(43),
              disabled_at: null,
              revoked_at: null,
              expires_at: null,
              gallery_id: null,
              view_count: gets,
              last_viewed_at: null,
              unread: 0,
            },
          ],
          comments: [],
          galleries: [],
          media: [],
        },
      });
    });
    await a.evaluate(() => window.dispatchEvent(new Event('focus')));
    await a.getByRole('button', { name: 'Invoices', exact: true }).click();
    await expect(a.locator('table')).toContainText('Client link', { timeout: 10000 });
    await a.locator('button.table-link').filter({ hasText: doc.number }).click();
    await a.getByRole('button', { name: 'Client link', exact: true }).click();
    const dialog = a.getByRole('dialog', { name: 'Client link', exact: true });
    await expect.poll(() => reads).toBeGreaterThan(0);
    await expect.poll(() => gets, { timeout: 10000 }).toBeGreaterThan(2);
    await expect(dialog).not.toContainText('Could not mark comments as read.');
    await expect(dialog.getByLabel('Private client URL')).toHaveValue(new RegExp('/c/a{43}$'));
  } finally {
    await devices.close();
  }
});
