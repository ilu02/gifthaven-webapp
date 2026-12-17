import { adminId, accessToken, audit, clientId, configured, connection, db, google, randomToken, redirectUri, sha256, syncBooking } from '../_shared/googleCalendar.ts';
import { json, preflight, smallJson } from '../_shared/http.ts';

const scopes = [
  'openid', 'email',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.events',
];
const uuid = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);

async function calendarList() {
  const linked = await connection();
  if (!linked) throw new Error('Connect Google Calendar first');
  const access = await accessToken(linked.refresh_secret_id);
  const items: Record<string, unknown>[] = [];
  let page: string | undefined;
  do {
    const query = new URLSearchParams({ maxResults: '250', ...(page ? { pageToken: page } : {}) });
    const result = await google(access, `users/me/calendarList?${query}`);
    if (Array.isArray(result.items)) items.push(...result.items);
    page = typeof result.nextPageToken === 'string' ? result.nextPageToken : undefined;
  } while (page && items.length < 1000);
  return items.filter(item => item && typeof item === 'object' && typeof item.id === 'string' && ['owner', 'writer', 'writerWithoutPrivateAccess'].includes(String(item.accessRole)))
    .map(item => ({ id: item.id as string, name: typeof item.summary === 'string' ? item.summary : item.id as string,
      accessRole: typeof item.accessRole === 'string' ? item.accessRole : '' }));
}

async function batch(ids: string[], force: boolean) {
  let synced = 0; let failed = 0;
  for (const id of ids) {
    try { const result = await syncBooking(id, force); if (result.status !== 'DISABLED') synced++; }
    catch { failed++; }
  }
  return { synced, failed };
}

Deno.serve(async request => {
  const early = preflight(request);
  if (early) return early;
  try {
    const input = await smallJson(request);
    const action = input.action;
    if (action === 'cron') {
      const secret = Deno.env.get('GOOGLE_CALENDAR_CRON_SECRET');
      if (!secret || request.headers.get('x-calendar-cron-secret') !== secret) return json({ error: 'Unauthorized' }, 401, request);
      const linked = await connection();
      if (!linked?.sync_enabled || !linked.selected_calendar_id) return json({ synced: 0, failed: 0 }, 200, request);
      const { data, error } = await db().from('event_calendar_syncs').select('enquiry_id')
        .in('sync_status', ['PENDING', 'FAILED']).order('updated_at').limit(25);
      if (error) throw new Error('Queue unavailable');
      return json(await batch((data ?? []).map(item => item.enquiry_id), false), 200, request);
    }
    const admin = await adminId(request);
    if (!admin) return json({ error: 'Admin access required' }, 403, request);
    if (action === 'status') {
      const linked = await connection();
      if (!linked) return json({ connected: false, configured }, 200, request);
      return json({ connected: true, configured, account: linked.google_account_email,
        calendarId: linked.selected_calendar_id, calendarName: linked.selected_calendar_name,
        syncEnabled: linked.sync_enabled, lastSync: linked.last_successful_sync_at, lastError: linked.last_sync_error }, 200, request);
    }
    if (!configured) return json({ error: 'Google Calendar requires server configuration' }, 503, request);
    if (action === 'start') {
      const state = randomToken();
      const verifier = randomToken() + randomToken();
      const hash = await sha256(state);
      const challenge = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))))
        .replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
      const { error } = await db().from('google_oauth_states').insert({ state_hash: hash, admin_id: admin,
        pkce_verifier: verifier, expires_at: new Date(Date.now() + 10 * 60_000).toISOString() });
      if (error) throw new Error('Unable to start Google connection');
      const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
      for (const [key, value] of Object.entries({ client_id: clientId, redirect_uri: redirectUri, response_type: 'code',
        scope: scopes.join(' '), access_type: 'offline', prompt: 'consent select_account', state,
        code_challenge: challenge, code_challenge_method: 'S256' })) url.searchParams.set(key, value);
      return json({ url: url.toString() }, 200, request);
    }
    if (action === 'calendars') return json({ calendars: await calendarList() }, 200, request);
    if (action === 'test') { await calendarList(); return json({ ok: true }, 200, request); }
    if (action === 'save') {
      if (typeof input.calendarId !== 'string' || input.calendarId.length > 512 || typeof input.syncEnabled !== 'boolean') return json({ error: 'Invalid calendar selection' }, 400, request);
      const selected = (await calendarList()).find(item => item.id === input.calendarId);
      if (!selected) return json({ error: 'Select a writable calendar' }, 400, request);
      const linked = await connection();
      if (!linked) return json({ error: 'Connect Google Calendar first' }, 400, request);
      const { error } = await db().from('google_calendar_connections').update({ selected_calendar_id: selected.id,
        selected_calendar_name: selected.name, sync_enabled: input.syncEnabled }).eq('id', linked.id);
      if (error) throw new Error('Unable to save calendar selection');
      return json({ ok: true }, 200, request);
    }
    if (action === 'sync') {
      if (!uuid(input.enquiryId)) return json({ error: 'Invalid event' }, 400, request);
      await audit('SYNC_RETRIED', input.enquiryId);
      return json(await syncBooking(input.enquiryId, true), 200, request);
    }
    if (action === 'sync-all') {
      const linked = await connection();
      if (!linked?.selected_calendar_id) return json({ error: 'Select a calendar first' }, 400, request);
      const { data, error } = await db().from('enquiries').select('id').eq('status', 'CONFIRMED').gte('event_date', new Date().toISOString().slice(0, 10)).order('event_date').limit(500);
      if (error) throw new Error('Upcoming events unavailable');
      const ids = (data ?? []).map(item => item.id);
      if (!ids.length) return json({ synced: 0, failed: 0, remaining: 0 }, 200, request);
      const { data: mapped, error: mapError } = await db().from('event_calendar_syncs').select('enquiry_id,calendar_id,sync_status').in('enquiry_id', ids);
      if (mapError) throw new Error('Calendar queue unavailable');
      const synced = new Set((mapped ?? []).filter(row => row.calendar_id === linked.selected_calendar_id && row.sync_status === 'SYNCED').map(row => row.enquiry_id));
      const pending = ids.filter(id => !synced.has(id));
      return json({ ...await batch(pending.slice(0, 10), true), remaining: Math.max(0, pending.length - 10) }, 200, request);
    }
    if (action === 'disconnect') {
      const linked = await connection();
      if (!linked) return json({ ok: true }, 200, request);
      const { data: token } = await db().rpc('calendar_vault_secret', { p_id: linked.refresh_secret_id });
      if (typeof token === 'string') await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }), signal: AbortSignal.timeout(10000) }).catch(() => null);
      const { error: secretError } = await db().rpc('calendar_vault_delete', { p_id: linked.refresh_secret_id });
      if (secretError) throw new Error('Unable to disconnect calendar');
      const { error } = await db().from('google_calendar_connections').delete().eq('id', linked.id);
      if (error) throw new Error('Unable to disconnect calendar');
      await audit('CALENDAR_DISCONNECTED');
      return json({ ok: true }, 200, request);
    }
    return json({ error: 'Invalid action' }, 400, request);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Calendar operation unavailable';
    const safe = ['Google Calendar connection needs attention', 'Connect Google Calendar first', 'Confirmed event unavailable', 'Calendar request failed'].some(value => message.startsWith(value));
    return json({ error: safe ? message : 'Calendar operation unavailable' }, 500, request);
  }
});
