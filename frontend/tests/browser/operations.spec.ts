import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
const id = '00000000-0000-4000-8000-000000000001';
const timestamp = '2026-01-01T12:00:00Z';
const user = {
  id,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'admin@example.test',
  app_metadata: {},
  user_metadata: {},
  created_at: timestamp,
};
const encoded = Buffer.from(
  JSON.stringify({ exp: 4102444800, sub: id, aud: 'authenticated', role: 'authenticated' }),
).toString('base64url');
const session = {
  access_token: `eyJhbGciOiJIUzI1NiJ9.${encoded}.synthetic-signature`,
  refresh_token: 'synthetic-refresh',
  token_type: 'bearer',
  expires_in: 3600,
  user,
};
type Row = Record<string, unknown>;
async function setup(page: Page) {
  page.on('pageerror', (error) => {
    throw error;
  });
  const enquiry: Row = {
    id,
    customer_id: id,
    customer_name: 'Synthetic Customer',
    phone: '0971234567',
    email: 'customer@example.test',
    whatsapp: '0971234567',
    event_type: 'Dinner',
    event_date: '2099-10-24',
    event_time: '18:00',
    location: 'Synthetic garden',
    guest_count: 20,
    status: 'CONFIRMED',
    operational_status: 'PLANNING',
    created_at: timestamp,
    updated_at: timestamp,
    tracking_token: '1'.repeat(64),
    reference: 'GH-E-2099-000001',
  };
  const db: Record<string, Row[]> = {
    profiles: [{ id, role: 'admin', full_name: 'Synthetic Admin', created_at: timestamp }],
    enquiries: [enquiry],
    customer_summaries: [
      {
        id,
        full_name: 'Synthetic Customer',
        email: 'customer@example.test',
        phone: '0971234567',
        whatsapp: '0971234567',
        enquiry_count: 2,
        confirmed_events: 1,
        last_activity: timestamp,
      },
    ],
    customer_notes: [],
    event_tasks: [
      {
        id,
        enquiry_id: id,
        title: 'Confirm venue',
        description: 'Call venue manager',
        status: 'TODO',
        priority: 'HIGH',
        due_date: '2020-01-01',
        assigned_to: id,
        sort_order: 0,
        created_at: timestamp,
      },
    ],
    suppliers: [{ id, name: 'Synthetic florist', category: 'Flowers', active: true, phone: '0971234567' }],
    event_suppliers: [],
    event_requirements: [],
    event_calendar_syncs: [],
    checklist_templates: [],
    enquiry_notes: [],
    customer_updates: [],
    quotations: [],
    enquiry_services: [],
    inspiration_images: [],
    services: [],
    gallery_images: [],
    portfolio_photo_overrides: [],
    reviews: [],
    business_settings: [
      {
        id,
        business_name: 'GiftHeaven',
        default_currency: 'ZMW',
        default_deposit_type: 'NONE',
        default_deposit_value: 0,
      },
    ],
  };
  let next = 10;
  await page.route('http://127.0.0.1:54325/**', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname;
    const headers = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'content-type': 'application/json',
    };
    const respond = (body: unknown, status = 200, total?: number) =>
      route.fulfill({
        status,
        headers: {
          ...headers,
          ...(total === undefined ? {} : { 'content-range': `0-${Math.max(0, total - 1)}/${total}` }),
        },
        body: JSON.stringify(body),
      });
    if (req.method() === 'OPTIONS') return respond({});
    if (path.endsWith('/auth/v1/token')) return respond(session);
    if (path.endsWith('/auth/v1/user')) return respond(user);
    if (path.endsWith('/auth/v1/logout')) return respond({});
    if (path.endsWith('/functions/v1/google-calendar')) return respond({ connected: false, configured: false });
    if (path.endsWith('/event_task_summaries'))
      return respond([
        {
          enquiry_id: id,
          total: db.event_tasks.length,
          done: db.event_tasks.filter((t) => t.status === 'DONE').length,
        },
      ]);
    if (path.endsWith('/rpc/apply_event_checklist')) {
      const body = req.postDataJSON() as Row;
      const template = db.checklist_templates.find((t) => t.id === body.p_template_id);
      for (const title of (template?.titles as string[]) || [])
        if (!db.event_tasks.some((t) => t.title === title))
          db.event_tasks.push({
            id: `task-${next++}`,
            enquiry_id: id,
            title,
            status: 'TODO',
            priority: 'NORMAL',
            sort_order: 1,
            created_at: timestamp,
          });
      return respond(1);
    }
    const table = path.split('/').pop() || '';
    if (!(table in db)) return respond({ error: 'Unexpected fixture endpoint' }, 501);
    const match = (r: Row) => {
      for (const [k, v] of url.searchParams)
        if (v.startsWith('eq.') && String(r[k]) !== v.slice(3)) return false;
      return true;
    };
    let rows = db[table].filter(match);
    if (req.method() === 'POST') {
      const r = { ...(req.postDataJSON() as Row), id: `synthetic-${next++}`, created_at: timestamp };
      db[table].push(r);
      rows = [r];
    }
    if (req.method() === 'PATCH') {
      const patch = req.postDataJSON() as Row;
      rows.forEach((r) => Object.assign(r, patch));
      if (table === 'enquiries' && patch.status === 'COMPLETED') enquiry.operational_status = 'COMPLETED';
    }
    if (req.method() === 'DELETE') db[table] = db[table].filter((r) => !match(r));
    if (table === 'event_tasks') rows = rows.map((r) => ({ ...r, enquiries: enquiry }));
    if (req.method() === 'HEAD')
      return route.fulfill({
        status: 200,
        headers: { ...headers, 'content-range': `*/${rows.length}` },
        body: '',
      });
    return respond(
      req.headers().accept?.includes('vnd.pgrst.object') ? (rows[0] ?? null) : rows,
      200,
      rows.length,
    );
  });
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill('admin@example.test');
  await page.getByLabel('Password', { exact: true }).fill('synthetic-password');
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  return db;
}
test('admin edits a bundled portfolio photo category and caption for the public gallery', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const db = await setup(page);
  await page.goto('/admin/gallery');
  const photo = page.locator('.admin-gallery-card').filter({ hasText: 'A birthday beneath the canopy' });
  await photo.getByRole('button', { name: 'Edit category and caption' }).click();
  const form = page.locator('#portfolio-form');
  await form.getByLabel('Caption').fill('Garden picnic celebration');
  await form.getByLabel('Category').selectOption('Backdrops');
  await form.getByRole('button', { name: 'Save portfolio photo' }).click();
  await expect(page.getByText('Portfolio photo updated.')).toBeVisible();
  expect(db.portfolio_photo_overrides).toHaveLength(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.goto('/gallery');
  await page.getByRole('button', { name: 'Backdrops' }).click();
  await expect(page.getByRole('heading', { name: 'Garden picnic celebration' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});
test('admin can add a new portfolio category from the category dropdown', async ({ page }) => {
  const db = await setup(page);
  await page.goto('/admin/gallery');
  const photo = page.locator('.admin-gallery-card').filter({ hasText: 'A birthday beneath the canopy' });
  await photo.getByRole('button', { name: 'Edit category and caption' }).click();
  const form = page.locator('#portfolio-form');
  await form.getByLabel('Category').selectOption({ label: 'Add new category…' });
  await form.getByRole('textbox', { name: 'New category', exact: true }).fill('Garden Celebrations');
  await form.getByRole('button', { name: 'Save portfolio photo' }).click();
  expect(db.portfolio_photo_overrides[0].category).toBe('Garden Celebrations');
  await page.goto('/gallery');
  await page.getByRole('button', { name: 'Garden Celebrations' }).click();
  await expect(page.getByRole('heading', { name: 'A birthday beneath the canopy' })).toBeVisible();
});
test('recent enquiry rows open on cell click and remain keyboard accessible', async ({ page }) => {
  await setup(page);
  await page.goto('/admin');
  const row = page.locator('.admin-recent-enquiry-row').first();
  await expect(row).toContainText('Synthetic Customer');
  const eventCell = row.locator('td').nth(1);
  await eventCell.click();
  await expect(page).toHaveURL(new RegExp(`/admin/enquiries/${id}$`));
  await page.goto('/admin');
  const customerLink = page.getByRole('link', { name: 'View enquiry from Synthetic Customer' });
  await customerLink.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/admin/enquiries/${id}$`));
});
for (const width of [360, 430, 768, 1024, 1440])
  test(`operations layouts at ${width}px`, async ({ page }) => {
    test.setTimeout(60000);
    await page.setViewportSize({ width, height: 900 });
    await setup(page);
    for (const path of [
      '/admin/customers',
      `/admin/customers/${id}`,
      '/admin/tasks',
      '/admin/suppliers',
      '/admin/settings/integrations',
      `/admin/events/${id}`,
    ]) {
      await page.goto(path);
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.getByText('Unable to load', { exact: false })).toHaveCount(0);
      if (path.includes('/events/'))
        await expect(page.getByRole('heading', { name: 'Preparation checklist', exact: true })).toBeVisible();
      else if (path === '/admin/tasks')
        await expect(page.getByRole('heading', { name: 'Confirm venue' })).toBeVisible();
      else if (path === '/admin/suppliers')
        await expect(page.getByRole('heading', { name: 'Synthetic florist' })).toBeVisible();
      else if (path === '/admin/settings/integrations')
        await expect(page.getByRole('heading', { name: 'Google Calendar', exact: true })).toBeVisible();
      else await expect(page.getByRole('heading', { name: 'Synthetic Customer' })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBeTruthy();
    }
    if (width <= 430) {
      await page.getByRole('button', { name: 'Add task', exact: true }).click();
      await page.getByLabel('Task title', { exact: true }).focus();
      await expect(page.getByLabel('Task title', { exact: true })).toBeFocused();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBeTruthy();
      await page.getByRole('button', { name: 'Cancel', exact: true }).click();
      await page.getByRole('button', { name: 'Delete', exact: true }).click();
      await expect(page.getByRole('dialog', { name: 'Delete task?' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Delete task?' })).not.toBeVisible();
      await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
      await page
        .getByRole('navigation', { name: 'Admin navigation' })
        .getByRole('link', { name: 'Tasks', exact: true })
        .click();
      await expect(page.getByRole('button', { name: 'Open navigation', exact: true })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
      await page.goto(`/admin/events/${id}`);
      await expect(page.getByRole('heading', { name: 'Preparation checklist' })).toBeVisible();
    }
    await page.screenshot({ path: `test-results/operations-${width}.png`, fullPage: true });
  });

test('admin can choose, test, sync and disconnect a business calendar on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await setup(page);
  let connected = true;
  let selected = '';
  let auto = false;
  await page.route('http://127.0.0.1:54325/functions/v1/google-calendar', async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' } });
    const action = route.request().postDataJSON()?.action;
    const body = action === 'status' ? { connected, configured: true, account: 'synthetic@example.test', calendarId: selected, calendarName: selected ? 'GiftHeaven Events' : null, syncEnabled: auto, lastSync: null, lastError: null }
      : action === 'calendars' ? { calendars: [{ id: 'synthetic-calendar', name: 'GiftHeaven Events', accessRole: 'owner' }] }
      : action === 'save' ? (selected = route.request().postDataJSON().calendarId, auto = route.request().postDataJSON().syncEnabled, { ok: true })
      : action === 'test' ? { ok: true }
      : action === 'sync-all' ? { synced: 1, failed: 0 }
      : action === 'disconnect' ? (connected = false, { ok: true }) : { error: 'Unexpected action' };
    await route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }, body: JSON.stringify(body) });
  });
  await page.goto('/admin/settings/integrations');
  await expect(page.getByText('synthetic@example.test')).toBeVisible();
  await page.getByLabel('Business calendar').selectOption('synthetic-calendar');
  await page.getByLabel('Automatically sync confirmed events').check();
  await page.getByRole('button', { name: 'Save calendar' }).click();
  await expect(page.getByText('Calendar settings saved.')).toBeVisible();
  await page.getByRole('button', { name: 'Test connection' }).click();
  await expect(page.getByText('Google Calendar connection is working.')).toBeVisible();
  await page.getByRole('button', { name: 'Sync upcoming events' }).click();
  await expect(page.getByText(/1 upcoming events synchronized/)).toBeVisible();
  await page.getByRole('button', { name: 'Disconnect' }).click();
  const confirm = page.getByRole('dialog', { name: 'Disconnect Google Calendar?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Disconnect calendar' }).click();
  await expect(page.getByText('Not connected')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
});
test('admin checklist, templates, requirements, suppliers, CRM notes and completion warning', async ({
  page,
}) => {
  test.setTimeout(60000);
  const db = await setup(page);
  await page.goto(`/admin/events/${id}`);
  await page.getByRole('button', { name: 'Add task', exact: true }).click();
  await page.getByLabel('Task title', { exact: true }).fill('Prepare backdrop');
  await page.getByLabel('Description', { exact: true }).fill('Synthetic task');
  await page.getByRole('combobox', { name: 'Assigned to', exact: true }).selectOption(id);
  await page.getByLabel('Due date', { exact: true }).fill('2099-10-23');
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Prepare backdrop' })).toBeVisible();
  const card = page
    .locator('.ops-card')
    .filter({ has: page.getByRole('heading', { name: 'Prepare backdrop' }) });
  await card.getByRole('button', { name: 'Complete task', exact: true }).click();
  await expect(card.getByRole('button', { name: 'Reopen task' })).toBeVisible();
  await card.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Task title', { exact: true }).fill('Prepare final backdrop');
  await page.getByRole('button', { name: 'Save task', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Prepare final backdrop' })).toBeVisible();
  await page.getByText('Create or edit template', { exact: true }).click();
  await page.getByLabel('Template name').fill('Dinner template');
  await page.getByLabel('Task titles, one per line (up to 50)').fill('Arrange transport\nConfirm venue');
  await page.getByRole('button', { name: 'Save template' }).click();
  await expect(page.getByText('Checklist template saved.')).toBeVisible();
  await page
    .getByRole('combobox', { name: 'Template', exact: true })
    .selectOption({ label: 'Dinner template' });
  await page.getByRole('button', { name: 'Apply to this event' }).click();
  await expect(page.getByRole('heading', { name: 'Arrange transport' })).toBeVisible();
  await page.getByRole('button', { name: 'Add requirement' }).click();
  await page.getByLabel('Description', { exact: true }).fill('White chairs');
  await page.getByLabel('Quantity').fill('20');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'White chairs' })).toBeVisible();
  await page.getByRole('button', { name: 'Add event supplier' }).click();
  await page.getByRole('combobox', { name: 'Supplier', exact: true }).selectOption(id);
  await page.getByLabel('Purpose').fill('Table flowers');
  await page.getByLabel('Quoted cost (internal)').fill('500');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Table flowers · Planned')).toBeVisible();
  await page.getByRole('combobox', { name: 'Operational status', exact: true }).selectOption('READY');
  await page.getByRole('button', { name: 'Save operational status' }).click();
  await expect(page.getByText('Operational status saved.')).toBeVisible();
  await page.getByRole('combobox', { name: 'Enquiry status', exact: true }).selectOption('COMPLETED');
  await page.getByRole('button', { name: 'Save status', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('2 preparation tasks are still incomplete');
  await page.getByRole('button', { name: 'Complete event', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Operational status', exact: true })).toHaveValue(
    'COMPLETED',
  );
  await page
    .locator('.ops-card')
    .filter({ has: page.getByRole('heading', { name: 'Arrange transport' }) })
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete task', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Arrange transport' })).toHaveCount(0);
  await page.goto(`/admin/customers/${id}`);
  await page.getByLabel('Add note').fill('Prefers minimal décor.');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByText('Prefers minimal décor.', { exact: true })).toBeVisible();
  await page.goto('/admin/suppliers');
  await page.getByRole('button', { name: 'Add supplier' }).click();
  await page.getByLabel('Supplier name').fill('Synthetic transport');
  await page.getByRole('button', { name: 'Save supplier' }).click();
  await expect(page.getByRole('heading', { name: 'Synthetic transport' })).toBeVisible();
  const supplier = page
    .locator('.ops-card')
    .filter({ has: page.getByRole('heading', { name: 'Synthetic transport' }) });
  await supplier.getByRole('button', { name: 'Deactivate', exact: true }).click();
  await expect(supplier.getByRole('button', { name: 'Activate', exact: true })).toBeVisible();
  expect(db.event_requirements).toHaveLength(1);
  expect(db.event_suppliers[0].quoted_cost).toBe(500);
});
