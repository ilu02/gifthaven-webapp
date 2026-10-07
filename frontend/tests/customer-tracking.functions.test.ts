import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTrackingHandler, safeTrackingData } from '../../supabase/functions/get-customer-tracking/handler.ts';
import { createSendUpdateHandler, publicSiteOrigin } from '../../supabase/functions/send-customer-update/handler.ts';
import type { NotificationDependencies, NotificationDetails } from '../../supabase/functions/send-customer-update/handler.ts';
import { customerStatus, trackingTimeline, quotationLabel } from '../../supabase/functions/_shared/tracking.ts';
import { allowedSiteOrigins } from '../../supabase/functions/_shared/http.ts';

// Synthetic fixtures only. No live enquiry, access token or provider credential.
const token = '1'.repeat(64);
const snapshot = {
  reference: 'GH-E-2099-000001', eventType: 'Dinner', eventDate: '2099-10-24', eventTime: '18:00:00',
  location: 'Test venue', guestCount: 20, status: 'REVIEWING',
  updates: [{ id: 'test-update', type: 'GENERAL', message: 'Your event is being reviewed.', createdAt: '2099-09-27T09:00:00Z', created_by: 'PRIVATE_ADMIN' }],
  notes: 'PRIVATE_NOTE', email: 'private@example.test', tracking_token: token,
};
const request = (body: unknown, auth = false) => new Request('https://example.test/functions/v1/test', {
  method: 'POST', headers: auth ? { Authorization: 'Bearer synthetic-test-jwt' } : {}, body: JSON.stringify(body),
});

test('tracking rejects malformed tokens before database lookup', async () => {
  let calls = 0;
  const handler = createTrackingHandler(async () => { calls++; return snapshot; });
  for (const value of ['', 'GH-E-2099-000001', '123', null, {}, 'x'.repeat(64)]) {
    const result = await handler(request({ token: value }));
    assert.equal(result.status, 404);
  }
  assert.equal(calls, 0);
});

test('valid tracking response is projected again, never raw rows or admin metadata', async () => {
  const result = await createTrackingHandler(async actual => { assert.equal(actual, token); return snapshot; })(request({ token }));
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('Cache-Control'), 'no-store, private');
  const text = await result.text();
  for (const secret of ['PRIVATE_NOTE', 'PRIVATE_ADMIN', 'private@example.test', token, 'tracking_token']) assert.ok(!text.includes(secret));
  const body = JSON.parse(text);
  assert.equal(body.status.label, 'Under Review');
  assert.equal(body.quotation, null); assert.equal(body.payment, null); assert.deepEqual(body.receipts, []);
});

test('missing and rotated-out tokens have the same safe failure', async () => {
  const result = await createTrackingHandler(async () => null)(request({ token }));
  assert.equal(result.status, 404);
  assert.match((await result.json()).error, /invalid or no longer active/);
});

test('database failures and malformed projections do not expose technical errors', async () => {
  for (const load of [async () => { throw new Error('SQL SECRET'); }, async () => ({ id: 'private' })]) {
    const response = await createTrackingHandler(load)(request({ token }));
    assert.equal(response.status, 503);
    assert.ok(!(await response.text()).includes('SECRET'));
  }
  assert.throws(() => safeTrackingData({ ...snapshot, guestCount: '20' }));
});

test('tracking HTTP boundary supports CORS but disallows GET/body abuse', async () => {
  const handler = createTrackingHandler(async () => snapshot);
  assert.equal((await handler(new Request('https://example.test', { method: 'OPTIONS' }))).status, 204);
  const local = await handler(new Request('https://example.test', { method: 'OPTIONS', headers: { Origin: 'http://localhost:5173' } }));
  assert.equal(local.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173');
  const foreign = await handler(new Request('https://example.test', { method: 'OPTIONS', headers: { Origin: 'https://untrusted.test' } }));
  assert.equal(foreign.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal((await handler(new Request('https://example.test'))).status, 405);
  assert.equal((await handler(request({ token, padding: 'a'.repeat(5000) }))).status, 400);
  assert.equal((await handler(new Request('https://example.test', { method: 'POST', body: '{' }))).status, 400);
});

test('configured preview origins are exact and do not grant foreign CORS', () => {
  const allowed = allowedSiteOrigins('https://giftheaven.example', 'https://preview-one.vercel.app, https://preview-two.vercel.app');
  assert.equal(allowed.has('https://preview-one.vercel.app'), true);
  assert.equal(allowed.has('https://preview-two.vercel.app'), true);
  assert.equal(allowed.has('https://preview-one.vercel.app.evil.test'), false);
  assert.equal(allowed.has('https://foreign.test'), false);
  assert.equal(allowed.has('http://preview-one.vercel.app'), false);
});

test('status mapping never invents quotation acceptance, payment or skipped history', () => {
  assert.equal(quotationLabel('DRAFT'), 'Not Ready');
  assert.equal(quotationLabel('SENT'), 'Quotation Ready');
  assert.equal(quotationLabel('VIEWED'), 'Quotation Ready');
  assert.equal(quotationLabel('ACCEPTED'), 'Quotation Accepted');
  assert.equal(quotationLabel('DECLINED'), 'Quotation Declined');
  assert.equal(quotationLabel('EXPIRED'), 'Quotation Expired');
  assert.equal(customerStatus('QUOTED').code, 'PREPARING_QUOTATION');
  assert.equal(customerStatus('CANCELLED').label, 'Event Cancelled');
  assert.equal(customerStatus('COMPLETED').label, 'Event Completed');
  const timeline = trackingTimeline(customerStatus('COMPLETED'));
  assert.deepEqual(timeline.map(item => item.label), ['Request Received', 'Event Completed']);
  assert.equal(trackingTimeline(customerStatus('NEW'))[1].state, 'upcoming');
});

const updateId = '00000000-0000-4000-8000-000000000001';
const notification: NotificationDetails = {
  customerName: 'Test Customer', email: 'customer@example.test', message: 'Saved database message',
  reference: 'GH-E-2099-000001', eventType: 'Dinner', trackingToken: token, visible: true,
};
function dependencies(overrides: Partial<NotificationDependencies> = {}): NotificationDependencies {
  return {
    configured: true, siteUrl: 'https://example.test', authorize: async () => true,
    load: async () => notification, claim: async () => 'CLAIMED',
    send: async () => ({ status: 'ACCEPTED', providerId: 'synthetic-id' }), record: async () => {}, ...overrides,
  };
}

test('email requires verified admin before loading data or testing configuration', async () => {
  let loaded = false;
  const handler = createSendUpdateHandler(dependencies({ authorize: async () => false, load: async () => { loaded = true; return notification; } }));
  assert.equal((await handler(request({ updateId }))).status, 401);
  assert.equal((await handler(request({ updateId }, true))).status, 403);
  assert.equal(loaded, false);
});

test('unconfigured email is truthful and does not attempt delivery', async () => {
  const response = await createSendUpdateHandler(dependencies({ configured: false, send: async () => { throw new Error('Must not call provider'); } }))(request({ updateId }, true));
  assert.equal(response.status, 503);
  assert.equal((await response.json()).status, 'NOT_CONFIGURED');
});

test('email retrieves saved recipient/message and ignores arbitrary browser values', async () => {
  let recorded = '';
  const response = await createSendUpdateHandler(dependencies({
    send: async (id, details, url) => {
      assert.equal(id, updateId); assert.equal(details.email, 'customer@example.test');
      assert.equal(details.message, 'Saved database message'); assert.equal(url, `https://example.test/track/${token}`);
      return { status: 'ACCEPTED', providerId: 'synthetic-id' };
    }, record: async (_id, status) => { recorded = status; },
  }))(request({ updateId, email: 'attacker@example.test', message: 'injected', url: 'https://evil.test' }, true));
  assert.equal(response.status, 200); assert.equal(recorded, 'ACCEPTED');
  assert.equal((await response.json()).status, 'ACCEPTED');
});

test('private updates and missing recipients are never sent', async () => {
  for (const [details, expected] of [[null, 404], [{ ...notification, visible: false }, 404], [{ ...notification, email: null }, 422]] as const) {
    const response = await createSendUpdateHandler(dependencies({ load: async () => details, send: async () => { throw new Error('Must not send'); } }))(request({ updateId }, true));
    assert.equal(response.status, expected);
  }
});

test('email duplicate and uncertain attempts cannot send twice', async () => {
  for (const [claim, expected] of [['ACCEPTED', 200], ['BUSY', 409]] as const) {
    let sent = false;
    const response = await createSendUpdateHandler(dependencies({ claim: async () => claim, send: async () => { sent = true; return { status: 'ACCEPTED', providerId: 'id' }; } }))(request({ updateId }, true));
    assert.equal(response.status, expected); assert.equal(sent, false);
  }
});

test('provider timeout records unknown and never claims notification sent', async () => {
  let recorded = '';
  const response = await createSendUpdateHandler(dependencies({ send: async () => { throw new Error('provider SECRET'); }, record: async (_id, status) => { recorded = status; } }))(request({ updateId }, true));
  assert.equal(response.status, 502); assert.equal(recorded, 'UNKNOWN');
  assert.ok(!(await response.text()).includes('SECRET'));
});

test('email links require an operator-configured HTTPS site origin', () => {
  for (const invalid of [undefined, '', 'http://example.test', 'https://user:pass@example.test', 'https://example.test/path', 'https://example.test?track=evil']) assert.equal(publicSiteOrigin(invalid), null);
  assert.equal(publicSiteOrigin('https://example.test/'), 'https://example.test');
});

test('published quotation projection is allowlisted and links only to quote routes', () => {
  const quotation = { number: 'GH-Q-2099-000001', status: 'SENT', path: `/quote/${token}`, created_by: 'PRIVATE_ADMIN' };
  const result = safeTrackingData({ ...snapshot, status: 'QUOTED', quotation });
  assert.equal(result.status.label, 'Quotation Ready');
  assert.deepEqual(result.quotation, { number: quotation.number, status: 'SENT', path: quotation.path, label: 'Quotation Ready' });
  assert.throws(() => safeTrackingData({ ...snapshot, quotation: { ...quotation, status: 'DRAFT' } }));
  assert.throws(() => safeTrackingData({ ...snapshot, quotation: { ...quotation, path: 'https://evil.test' } }));
  assert.equal(safeTrackingData({ ...snapshot, status: 'CONFIRMED', quotation: { ...quotation, status: 'ACCEPTED' } }).status.label, 'Event Confirmed');
});
