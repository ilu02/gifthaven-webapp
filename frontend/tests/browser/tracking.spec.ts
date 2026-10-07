import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { customerStatus, trackingTimeline } from '../../../supabase/functions/_shared/tracking';

// All requests are intercepted. These fixtures never touch a real Supabase
// project, customer record, WhatsApp chat or email provider.
const token = '1'.repeat(64);
const rotated = '2'.repeat(64);
const id = '00000000-0000-4000-8000-000000000001';
const timestamp = '2099-09-27T10:00:00Z';
const enquiry = {
  id, customer_id: id, operational_status: 'NOT_STARTED', completed_at: null, customer_name: 'Test Customer', email: 'customer@example.test', phone: '000000000', whatsapp: '0970000000',
  event_type: 'Dinner', custom_event_type: null, event_date: '2099-10-24', event_time: '18:00:00',
  location: 'Test garden, Lusaka', venue_name: null, venue_type: 'Outdoor', guest_count: 20,
  budget: 'K2,500 - K5,000', style: 'Elegant', custom_style: null, colours: 'Cream and rose',
  notes: 'PRIVATE CUSTOMER NOTE', status: 'REVIEWING', created_at: timestamp, updated_at: timestamp,
  reference: 'GH-E-2099-000001', tracking_token: token, tracking_token_created_at: timestamp,
};
const service = { id, name: 'Dinner Setup', slug: 'dinner-setup', description: 'A thoughtful setting for a special meal.', active: true, display_order: 1, image_url: null, created_at: timestamp, updated_at: timestamp };
const user = { id, aud: 'authenticated', role: 'authenticated', email: 'admin@example.test', app_metadata: {}, user_metadata: {}, created_at: timestamp };
const encoded = Buffer.from(JSON.stringify({ exp: 4102444800, sub: id, aud: 'authenticated', role: 'authenticated' })).toString('base64url');
const fakeSession = { access_token: `eyJhbGciOiJIUzI1NiJ9.${encoded}.synthetic-signature`, refresh_token: 'synthetic-refresh', token_type: 'bearer', expires_in: 3600, user };

type Update = { id: string; enquiry_id: string; message: string; update_type: string; created_at: string; created_by: string; visible_to_customer: boolean };
async function mockBackend(page: Page, initialStatus = 'REVIEWING', profileRole = 'admin') {
  const state = { token, status: initialStatus, updates: [
    { id: '00000000-0000-4000-8000-000000000002', enquiry_id: id, message: 'We are reviewing the venue details. Please let us know if anything changes.', update_type: 'INFORMATION_REQUIRED', created_at: timestamp, created_by: id, visible_to_customer: true },
    { id: '00000000-0000-4000-8000-000000000003', enquiry_id: id, message: 'Thank you for your request. We look forward to helping you celebrate.', update_type: 'GENERAL', created_at: '2099-09-26T09:00:00Z', created_by: id, visible_to_customer: true },
  ] as Update[], submits: 0, emailCalls: 0, settings: { id, business_name: 'GiftHeaven', tagline: '', phone: '', whatsapp: '', email: '', address: '', instagram_url: '', tiktok_url: '', facebook_url: '', default_currency: 'ZMW', quotation_terms: '', payment_instructions: '', default_deposit_type: 'NONE', default_deposit_value: 0, updated_at: timestamp } };
  await page.route('http://127.0.0.1:54325/**', async route => {
    const req = route.request(); const url = new URL(req.url()); const path = url.pathname;
    const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' };
    const respond = (body: unknown, status = 200) => route.fulfill({ status, headers, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return respond({});
    if (path.endsWith('/auth/v1/token')) return respond(fakeSession);
    if (path.endsWith('/auth/v1/user')) return respond(user);
    if (path.endsWith('/auth/v1/logout')) return respond({});
    if (path.endsWith('/functions/v1/get-customer-tracking')) {
      if (req.postDataJSON().token !== state.token) return respond({ error: 'This tracking link is invalid or no longer active.' }, 404);
      const status = customerStatus(state.status);
      return respond({ reference: enquiry.reference, eventType: enquiry.event_type, eventDate: enquiry.event_date, eventTime: enquiry.event_time, location: enquiry.location, guestCount: enquiry.guest_count, status, timeline: trackingTimeline(status), updates: state.updates.filter(u => u.visible_to_customer).map(u => ({ id: u.id, message: u.message, type: u.update_type, createdAt: u.created_at })), quotation: null, payment: null, receipts: [] });
    }
    if (path.endsWith('/functions/v1/get-public-quotation')) return respond({ error: 'This quotation link is invalid.' }, 404);
    if (path.endsWith('/functions/v1/send-customer-update')) { state.emailCalls++; return respond({ status: 'NOT_CONFIGURED', message: 'Email delivery requires configuration.' }, 503); }
    if (path.endsWith('/rpc/regenerate_tracking_token')) { state.token = rotated; return respond({ tracking_token: rotated, tracking_token_created_at: timestamp }); }
    if (path.endsWith('/rpc/submit_enquiry')) { state.submits++; return respond({ enquiry_id: id, upload_token: id, reference: enquiry.reference, tracking_token: state.token }); }
    if (path.endsWith('/profiles')) return respond({ id, role: profileRole, full_name: 'Test Admin', created_at: timestamp, updated_at: timestamp });
    if (path.endsWith('/business_settings')) {
      if (req.method() === 'PATCH') state.settings = { ...state.settings, ...req.postDataJSON() };
      return respond(state.settings);
    }
    if (path.endsWith('/enquiries')) {
      if (req.method() === 'HEAD') return route.fulfill({ status: 200, headers: { ...headers, 'content-range': '0-0/1' }, body: '' });
      const row = { ...enquiry, tracking_token: state.token };
      return respond(url.searchParams.has('id') ? row : [row]);
    }
    if (path.endsWith('/enquiry_services')) return respond([{ service_id: id }]);
    if (path.endsWith('/services')) return respond([service]);
    if (path.endsWith('/customer_updates')) {
      if (req.method() === 'POST') {
        const body = req.postDataJSON();
        const saved = { ...body, id: '00000000-0000-4000-8000-000000000004', created_at: timestamp, created_by: id };
        state.updates.unshift(saved); return respond(saved);
      }
      if (req.method() === 'DELETE') { state.updates = state.updates.filter(u => `eq.${u.id}` !== url.searchParams.get('id')); return respond({}); }
      return respond(state.updates);
    }
    if (path.endsWith('/quotations')) return respond(url.searchParams.has('enquiry_id') || url.searchParams.has('id') ? null : []);
    if (['/event_tasks','/event_task_summaries','/event_requirements','/event_suppliers','/checklist_templates','/suppliers'].some(suffix => path.endsWith(suffix))) return respond([]);
    if (path.endsWith('/enquiry_notes')) return respond([]);
    if (['/gallery_images', '/reviews', '/inspiration_images'].some(suffix => path.endsWith(suffix))) return respond([]);
    return respond({ error: `Unexpected test endpoint ${path}` }, 501);
  });
  return state;
}
async function login(page: Page) {
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill('admin@example.test');
  await page.getByLabel('Password', { exact: true }).fill('synthetic-test-password');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/admin$/);
}

for (const width of [360, 390, 768, 1280]) {
  test(`customer tracking is readable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 }); await mockBackend(page);
    await page.goto(`/track/${token}`);
    await expect(page.getByRole('heading', { name: 'Under Review', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Latest Update' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Update History' })).toBeVisible();
    await expect(page.getByText(enquiry.reference, { exact: true })).toBeVisible();
    await expect(page.getByText('PRIVATE CUSTOMER NOTE')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Open account menu' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'no-referrer');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
    await page.screenshot({ path: `test-results/tracking-${width}.png`, fullPage: true });
  });
}

test('tracking refreshes customer updates and clears revoked links', async ({ page }) => {
  const state = await mockBackend(page); await page.goto(`/track/${token}`);
  await expect(page.getByText(enquiry.reference, { exact: true })).toBeVisible();
  state.updates[0].message = 'A newly saved update';
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByText('A newly saved update')).toBeVisible();
  state.token = rotated;
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('heading', { name: /couldn’t find/ })).toBeVisible();
  await expect(page.getByText('A newly saved update')).toHaveCount(0);
});

test('invalid tracking token fails safely, offers contact', async ({ page }) => {
  await mockBackend(page); await page.goto('/track/not-a-token');
  await expect(page.getByRole('heading', { name: /couldn’t find/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Contact on Instagram/ })).toBeVisible();
});

test('invalid quotation link fails without customer details', async ({ page }) => {
  await mockBackend(page); await page.goto('/quote/not-a-token');
  await expect(page.getByRole('heading', { name: 'Quotation unavailable' })).toBeVisible();
  await expect(page.getByText('PRIVATE CUSTOMER NOTE')).toHaveCount(0);
});

for (const [state, label] of [['CANCELLED', 'Event Cancelled'], ['COMPLETED', 'Event Completed'], ['QUOTED', 'Quotation Being Prepared']]) {
  test(`${state} status is honest and preserves updates`, async ({ page }) => {
    await mockBackend(page, state); await page.goto(`/track/${token}`);
    await expect(page.getByRole('heading', { name: label, exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Latest Update' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'View Quotation' })).toHaveCount(0);
  });
}

test('admin updates, link rotation, navigation, route regression and logout', async ({ page, context }) => {
  test.setTimeout(60_000);
  const state = await mockBackend(page); await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await login(page);
  for (const route of ['/admin', '/admin/account', '/admin/settings', '/admin/enquiries', '/admin/quotations', '/admin/events', '/admin/services', '/admin/gallery', '/admin/reviews']) {
    await page.goto(route); await expect(page.locator('h1')).toBeVisible();
    await expect(page.getByRole('link', { name: /Open Website/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Open Website/ })).toHaveAttribute('target', '_blank');
  }
  await page.goto('/admin/account');
  await expect(page.locator('.admin-account-card dd').nth(0)).toHaveText('Test Admin');
  await expect(page.locator('.admin-account-card dd').nth(1)).toHaveText('admin@example.test');
  await expect(page.locator('.admin-account-card dd').nth(2)).toHaveText('Admin');
  await page.goto(`/admin/enquiries/${id}`);
  await expect(page.getByRole('heading', { name: 'Customer Updates' })).toBeVisible();
  await expect(page.getByText('PRIVATE CUSTOMER NOTE')).toBeVisible();
  await page.getByRole('button', { name: 'Add Customer Update' }).click();
  await page.getByLabel('Update Type').selectOption('INFORMATION_REQUIRED');
  await page.getByRole('button', { name: 'Use message template' }).click();
  await page.getByRole('textbox', { name: 'Message', exact: true }).fill('Please confirm your venue.');
  await page.getByRole('button', { name: 'Save Customer Update' }).click();
  await expect(page.getByText('Please confirm your venue.', { exact: true })).toBeVisible();
  expect(state.updates[0].message).toBe('Please confirm your venue.');
  await page.getByRole('button', { name: 'Copy Customer Tracking Link' }).click();
  await expect(page.getByText('Tracking link copied.', { exact: true })).toBeVisible();
  const share = page.getByRole('link', { name: /Share via WhatsApp/ }).first();
  expect(decodeURIComponent(await share.getAttribute('href') ?? '')).toContain(`/track/${token}`);
  expect(await share.getAttribute('href')).not.toContain('/admin');
  // Mock provider only; no real notification is sent.
  await page.getByRole('button', { name: 'Send via Email' }).first().click();
  await expect(page.getByRole('alert').filter({ hasText: 'Email is not configured' })).toBeVisible(); expect(state.emailCalls).toBe(1);
  await page.getByRole('button', { name: 'Regenerate Tracking Link', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText("invalidate the customer's previous tracking link");
  await page.getByRole('button', { name: 'Regenerate link', exact: true }).click();
  await expect(page.getByText(/Tracking link regenerated/)).toBeVisible();
  expect(decodeURIComponent(await share.getAttribute('href') ?? '')).toContain(`/track/${rotated}`);
  await page.screenshot({ path: 'test-results/admin-customer-updates.png', fullPage: true });
  await page.getByRole('button', { name: 'Delete update', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete update', exact: true }).click();
  await expect(page.getByText('Please confirm your venue.', { exact: true })).toHaveCount(0);
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('link', { name: /Open Website/ }).click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL('http://127.0.0.1:5184/');
  await expect(page).toHaveURL(/\/admin\/enquiries\//);
  await popup.close();
  await page.getByRole('button', { name: 'Open account menu' }).click();
  await expect(page.getByRole('menuitem', { name: /Open Website/ })).toHaveAttribute('target', '_blank');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menuitem', { name: /Open Website/ })).toHaveCount(0);
  await page.goto('/');
  await page.getByRole('button', { name: 'Open account menu' }).click();
  await expect(page.getByRole('menuitem', { name: /Open Admin Console/ })).toBeVisible();
  await page.getByRole('menuitem', { name: /Open Admin Console/ }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole('button', { name: 'Open account menu' }).click();
  await page.getByRole('menuitem', { name: 'Sign Out' }).click();
  await expect(page).toHaveURL(/\/admin\/login$/);
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Open account menu' })).toHaveCount(0);
});

test('admin can edit business settings on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const state = await mockBackend(page); await login(page);
  await page.goto('/admin/settings');
  await expect(page.getByRole('heading', { name: 'Business settings' })).toBeVisible();
  await page.getByLabel('Phone', { exact: true }).fill('+260971234567');
  await page.getByLabel('Tagline').fill('Thoughtful celebrations');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Settings saved.')).toBeVisible();
  expect(state.settings.phone).toBe('+260971234567');
  expect(state.settings.tagline).toBe('Thoughtful celebrations');
  await expect(page.locator('body')).toHaveJSProperty('scrollWidth', 360);
});

test('admin account menu stays usable on mobile and closes after outside click', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 }); await mockBackend(page); await login(page);
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open account menu' });
  await expect(trigger).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeVisible();
  await trigger.focus(); await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitem', { name: /Open Admin Console/ })).toBeFocused();
  await page.keyboard.press('ArrowDown'); await expect(page.getByRole('menuitem', { name: 'Account' })).toBeFocused();
  await page.keyboard.press('End'); await expect(page.getByRole('menuitem', { name: 'Sign Out' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.mouse.click(10, 700);
  await expect(page.getByRole('menuitem', { name: 'Account' })).toHaveCount(0);
  await trigger.click(); await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Plan Your Event' })).toBeVisible();
});

test('non-admin account cannot see switcher or enter admin routes', async ({ page }) => {
  await mockBackend(page, 'REVIEWING', 'customer');
  await page.goto('/admin/login');
  await page.getByLabel('Email').fill('admin@example.test');
  await page.getByLabel('Password', { exact: true }).fill('synthetic-test-password');
  await page.getByRole('button', { name: /sign in/i }).click();
  await expect(page.getByText('This account does not have administrator access.')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Open account menu' })).toHaveCount(0);
  for (const path of ['/admin/account','/admin/customers',`/admin/customers/${id}`,'/admin/tasks','/admin/suppliers',`/admin/events/${id}`]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login$/);
    await expect(page.getByRole('navigation', { name: 'Admin navigation' })).toHaveCount(0);
  }
});

test('published quotation remains readable on mobile and downloads a real PDF', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockBackend(page);
  await page.route('http://127.0.0.1:54325/functions/v1/get-public-quotation', route =>
    route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*', 'content-type': 'application/json' },
      body: JSON.stringify({
        quote_number: 'GH-Q-2099-000001', status: 'SENT', currency: 'ZMW',
        subtotal: 1500, discount_amount: 0, tax_amount: 0, total: 1500,
        customer_note: 'A synthetic staging proposal.', terms: 'Synthetic test terms.',
        valid_until: '2099-10-01', created_at: timestamp, customer_name: 'Test Customer',
        event_type: 'Dinner', event_date: '2099-10-24', event_time: '18:00',
        location: 'Test garden, Lusaka', items: [
          { description: 'Table styling', quantity: 1, unit_price: 1000, line_total: 1000 },
          { description: 'Flowers', quantity: 2, unit_price: 250, line_total: 500 },
        ],
      }),
    }),
  );
  await page.goto(`/quote/${token}`);
  await expect(page.getByRole('heading', { name: 'Your GiftHeaven quotation' })).toBeVisible();
  await expect(page.getByText('Table styling')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('GH-Q-2099-000001.pdf');
  const bytes = await readFile(await download.path());
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
  expect(bytes.length).toBeGreaterThan(1000);
});

test('public routes and enquiry submission retain working flow with tracking success', async ({ page }) => {
  const state = await mockBackend(page);
  for (const path of ['/', '/services', '/gallery', '/about', '/contact']) {
    await page.goto(path); await expect(page.locator('h1')).toBeVisible();
  }
  await page.goto('/services');
  const serviceImage = page.locator('.service-details .service-art img').first();
  await expect(serviceImage).toHaveAttribute('src', '/images/burgundy-birthday-dinner.jpg');
  await serviceImage.scrollIntoViewIfNeeded();
  await expect.poll(() => serviceImage.evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await page.goto('/plan-your-event');
  await page.getByText('Dinner', { exact: true }).click();
  const next = page.getByRole('button', { name: 'Continue →', exact: true });
  await next.click();
  await page.getByLabel('Event date').fill('2099-10-24'); await page.getByLabel('Location', { exact: true }).fill('Test garden, Lusaka');
  await next.click(); await page.locator('.event-choice').filter({ hasText: 'Dinner Setup' }).click(); await next.click();
  await page.getByText('Elegant', { exact: true }).click(); await next.click();
  await next.click(); await next.click();
  await page.getByLabel('Full name').fill('Test Customer'); await page.getByLabel('Phone number', { exact: true }).fill('0970000000');
  await next.click(); await page.getByRole('button', { name: 'Request My Quotation' }).click();
  await expect(page.getByRole('heading', { name: /has been received/ })).toBeVisible();
  await expect(page.getByText(`Reference: ${enquiry.reference}`, { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Track Your Request' })).toHaveAttribute('href', `/track/${token}`);
  expect(state.submits).toBe(1);
});
