import { test, expect } from '@playwright/test';
import {
  newLabDesign,
  type LabRecord,
  type LabRevision,
  type LabSubmission,
  type PublicLab,
} from '../../src/lib/client-lab';
import { mockCloud } from './cloud-fixture';

test('admin prepares a design, publishes, shares, reviews an option and publishes a revision', async ({
  page,
  context,
}) => {
  await context.route('**/api/auth/profile', (route) =>
    route.fulfill({
      json: {
        email: 'admin@example.test',
        role: 'business_admin',
        displayName: 'Lab test administrator',
      },
    }),
  );
  await mockCloud(context);
  let lab: LabRecord | null = null;
  const submissions: LabSubmission[] = [];
  const revisions: LabRevision[] = [];
  await context.route(/\/api\/client-lab(?:\?.*)?$/, async (route) => {
    if (route.request().method() === 'GET')
      return route.fulfill({ json: { labs: lab ? [lab] : [], submissions, revisions } });
    const b = route.request().postDataJSON();
    if (b.action === 'create')
      lab = {
        id: '00000000-0000-4000-8000-000000000010',
        recipient_name: b.recipient,
        draft: b.design,
        published: null,
        version: 1,
        revision: 0,
        raw_token: null,
        expires_at: null,
        revoked_at: null,
        archived_at: null,
        internal_notes: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    else if (lab) {
      if (b.version !== lab.version)
        return route.fulfill({
          status: 409,
          json: { error: 'This design changed on another device.' },
        });
      if (b.action === 'save') {
        lab.draft = b.design;
        lab.internal_notes = b.notes;
      }
      if (b.action === 'publish') {
        lab.published = structuredClone(lab.draft);
        lab.revision++;
        revisions.unshift({
          lab_id: lab.id,
          revision: lab.revision,
          design: structuredClone(lab.draft),
          created_at: new Date().toISOString(),
        });
      }
      if (b.action === 'share') {
        lab.raw_token = 'f'.repeat(43);
        lab.expires_at = '2099-12-31T12:00:00Z';
      }
      if (b.action === 'review') {
        const s = submissions.find((s) => s.id === b.submission)!;
        s.status = b.status;
        s.review_note = b.note;
      }
      lab.version++;
    }
    return route.fulfill({ json: { id: lab!.id } });
  });
  await page.goto('/admin');
  await page.getByRole('button', { name: 'Client Lab', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Client Lab', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'New design', exact: true }).click();
  await page.getByLabel('Client / intended recipient', { exact: true }).fill('Sample client');
  await page.getByRole('button', { name: 'Create design space', exact: true }).click();
  await page.getByLabel('Design title', { exact: true }).fill('Living room sliding window');
  await page.getByLabel('Internal workshop notes', { exact: true }).fill('PRIVATE COSTING NOTE');
  await expect(
    page.getByRole('button', { name: 'Publish revision 1', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Publish revision 1', exact: true }).click();
  await page.getByRole('button', { name: 'Create private link', exact: true }).click();
  await expect(page.getByLabel('Private client design URL')).toHaveValue(
    new RegExp(`/lab/${'f'.repeat(43)}$`),
  );
  expect(lab!.internal_notes).toBe('PRIVATE COSTING NOTE');
  submissions.push({
    id: '00000000-0000-4000-8000-000000000020',
    lab_id: lab!.id,
    revision: 1,
    baseline: structuredClone(lab!.published!),
    spec: { ...lab!.published!.spec, finish: 'bronze', width: 1800 },
    name: 'Sample visitor',
    option_name: 'Bronze with more light',
    message: 'Please add a top vent.',
    status: 'new',
    review_note: '',
    created_at: new Date().toISOString(),
  });
  await page.getByRole('button', { name: 'Refresh submissions' }).click();
  await expect(page.getByRole('heading', { name: 'Bronze with more light' })).toBeVisible();
  await expect(page.locator('.lab-submission')).toContainText('Please add a top vent.');
  await page.getByRole('button', { name: 'Inspect & review' }).click();
  await page.getByLabel('Review status', { exact: true }).selectOption('shortlisted');
  await page
    .getByLabel('Internal review note', { exact: true })
    .fill('Check vent clearance at site.');
  await page.getByRole('button', { name: 'Save review', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Use as draft', exact: true }).click();
  await expect(page.getByLabel('Overall frame width (mm)', { exact: true })).toHaveValue('1800');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await page.getByRole('button', { name: 'Publish revision 2', exact: true }).click();
  expect(lab!.revision).toBe(2);
  expect(submissions[0].baseline.spec.width).toBe(1524);
  expect(submissions[0].status).toBe('shortlisted');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/lab-admin.png', fullPage: true });
});

test('client can explore on mobile, retry safely and receive a review receipt', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const ids: string[] = [];
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/client-lab/*', async (route) => {
    const b = route.request().postDataJSON();
    ids.push(b.requestId);
    expect(b.spec.finish).toBe('bronze');
    expect(b.spec.width).toBe(1800);
    expect(b.message).toContain('vent');
    if (ids.length === 1) return route.abort('failed');
    return route.fulfill({
      json: {
        receipt: {
          id: '00000000-0000-4000-8000-000000000020',
          revision: 1,
          created_at: new Date().toISOString(),
        },
      },
    });
  });
  await page.goto('/lab/fixture');
  await page.getByRole('button', { name: 'Front', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Front', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.getByLabel('Preview opening', { exact: true }).focus();
  await page.getByLabel('Preview opening', { exact: true }).press('End');
  await expect(page.getByLabel('Preview opening', { exact: true })).toHaveValue('100');
  await page.getByLabel('Overall frame width (mm)', { exact: true }).fill('1800');
  await page.getByLabel('Frame finish', { exact: true }).selectOption('bronze');
  await page.getByLabel('Your name', { exact: true }).fill('Sample visitor');
  await page.getByLabel('Name this option', { exact: true }).fill('Bronze with more light');
  await page
    .getByLabel('Notes and requested additions', { exact: true })
    .fill('Please add a top vent.');
  await expect(page.locator('.lab-differences')).toContainText('1800 mm');
  await page.getByRole('button', { name: 'Send for review', exact: true }).click();
  await expect(page.locator('.lab-alert')).toContainText('Retry to recover its receipt');
  await expect(page.getByLabel('Overall frame width (mm)', { exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Retry sending this option', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Your design option was received' }),
  ).toBeVisible();
  expect(ids).toHaveLength(2);
  expect(ids[0]).toBe(ids[1]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  expect(errors).toEqual([]);
  await page.screenshot({ path: 'test-results/lab-client-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'test-results/lab-client-desktop.png', fullPage: true });
});

test('a newer workshop revision preserves the current client options until explicitly rebased', async ({
  page,
}) => {
  const next: PublicLab = {
    id: '00000000-0000-4000-8000-000000000010',
    recipient_name: 'Sample client',
    design: { ...newLabDesign(), title: 'Newer workshop baseline' },
    revision: 2,
    expires_at: '2099-12-31T12:00:00Z',
    updated_at: new Date().toISOString(),
  };
  let revisionSent = 0;
  await page.route('**/api/client-lab/*', (route) => {
    if (route.request().method() === 'GET') return route.fulfill({ json: { lab: next } });
    const b = route.request().postDataJSON();
    revisionSent = b.revision;
    if (b.revision === 1)
      return route.fulfill({
        status: 409,
        json: { error: 'The workshop published a newer revision. Your changes are still here.' },
      });
    return route.fulfill({
      json: {
        receipt: {
          id: '00000000-0000-4000-8000-000000000021',
          revision: 2,
          created_at: new Date().toISOString(),
        },
      },
    });
  });
  await page.goto('/lab/fixture');
  await page.getByLabel('Overall frame width (mm)', { exact: true }).fill('1750');
  await page.getByLabel('Your name', { exact: true }).fill('Visitor');
  await page.getByLabel('Notes and requested additions', { exact: true }).fill('Keep this note.');
  await page.getByRole('button', { name: 'Send for review', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Retry sending this option', exact: true }),
  ).toBeDisabled();
  await page.getByRole('button', { name: 'Check the newer revision', exact: true }).click();
  await expect(page.getByLabel('Overall frame width (mm)', { exact: true })).toHaveValue('1750');
  await page.getByRole('button', { name: 'Keep my options on new revision', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Newer workshop baseline' })).toBeVisible();
  await expect(page.getByLabel('Notes and requested additions', { exact: true })).toHaveValue(
    'Keep this note.',
  );
  await page.getByRole('button', { name: 'Send for review', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Your design option was received' }),
  ).toBeVisible();
  expect(revisionSent).toBe(2);
});

test('unavailable design links return one private unavailable page', async ({ page }) => {
  await page.goto('/lab/invalid-link');
  await expect(
    page.getByRole('heading', { name: 'This design link is unavailable' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send for review', exact: true })).toHaveCount(0);
});

test('Lab admin endpoints reject a public bearer as an admin session', async ({ request }) => {
  const headers = { authorization: `Bearer ${'a'.repeat(43)}`, origin: 'http://localhost:3000' };
  expect((await request.get('/api/client-lab', { headers })).status()).toBe(401);
  expect(
    (
      await request.post('/api/client-lab', {
        headers,
        data: { action: 'publish', id: '00000000-0000-4000-8000-000000000010', version: 1 },
      })
    ).status(),
  ).toBe(401);
  const unavailable = await request.get('/lab/invalid-link');
  expect(unavailable.headers()['referrer-policy']).toBe('no-referrer');
  expect(unavailable.headers()['cache-control']).toContain('no-store');
  expect(unavailable.headers()['x-robots-tag']).toBe('noindex, nofollow');
});
