import { createClient } from 'npm:@supabase/supabase-js@2.117.1';

export const siteUrl = Deno.env.get('PUBLIC_SITE_URL') ?? '';
export const redirectUri = Deno.env.get('GOOGLE_REDIRECT_URI') ?? '';
export const clientId = Deno.env.get('GOOGLE_CLIENT_ID') ?? '';
export const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET') ?? '';
const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
export const configured = Boolean(siteUrl && redirectUri && clientId && clientSecret && supabaseUrl && serviceKey);

export function db() {
  if (!supabaseUrl || !serviceKey) throw new Error('Server configuration unavailable');
  return createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}
export async function adminId(request: Request): Promise<string | null> {
  const jwt = request.headers.get('Authorization')?.replace(/^Bearer /i, '') || '';
  if (!jwt) return null;
  const client = db();
  const { data, error } = await client.auth.getUser(jwt);
  if (error || !data.user) return null;
  const { data: profile } = await client.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  return profile?.role === 'admin' ? data.user.id : null;
}
export function hex(bytes: Uint8Array): string { return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join(''); }
export function randomToken() { return hex(crypto.getRandomValues(new Uint8Array(32))); }
export async function sha256(value: string) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))); }
export function base64url(bytes: Uint8Array) { return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''); }

export async function tokenRequest(parameters: Record<string, string>) {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...parameters }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Google authorization needs attention');
  const data: unknown = await response.json();
  if (!data || typeof data !== 'object' || !('access_token' in data) || typeof data.access_token !== 'string') throw new Error('Google authorization needs attention');
  return data as { access_token: string; refresh_token?: string };
}
export async function google(accessToken: string, path: string, init?: RequestInit): Promise<Record<string, unknown>> {
  const response = await fetch(`https://www.googleapis.com/calendar/v3/${path}`, {
    ...init, headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', ...(init?.headers || {}) },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? 'Google Calendar connection needs attention' : `Calendar request failed (${response.status})`);
  if (response.status === 204) return {};
  return await response.json() as Record<string, unknown>;
}
export async function connection() {
  const { data, error } = await db().from('google_calendar_connections').select('*').eq('singleton', true).maybeSingle();
  if (error) throw new Error('Calendar connection unavailable');
  return data;
}
export async function accessToken(refreshSecretId: string) {
  const { data, error } = await db().rpc('calendar_vault_secret', { p_id: refreshSecretId });
  if (error || typeof data !== 'string') throw new Error('Google Calendar connection needs attention');
  return (await tokenRequest({ grant_type: 'refresh_token', refresh_token: data })).access_token;
}
export const eventId = (id: string) => `gh${id.replaceAll('-', '')}`;
export async function audit(eventType: string, enquiryId?: string) {
  await db().from('google_calendar_audit').insert({ event_type: eventType, enquiry_id: enquiryId || null });
}

export interface CalendarBooking {
  id: string; reference: string; customer_name: string; event_type: string; custom_event_type: string | null;
  event_date: string; event_time: string | null; event_end_time: string | null;
  venue_name: string | null; location: string; guest_count: number | null; status: string;
}
export interface CalendarSettings {
  business_timezone: string; default_event_duration_minutes: number; calendar_reminders_minutes: number[];
}
export function eventBody(booking: CalendarBooking, settings: CalendarSettings) {
  const title = `GiftHeaven | ${booking.customer_name} - ${booking.custom_event_type || booking.event_type}`;
  const isCancelled = booking.status === 'CANCELLED';
  const description = [
    'GiftHeaven Event', `Reference: ${booking.reference}`, `Customer: ${booking.customer_name}`,
    `Event: ${booking.custom_event_type || booking.event_type}`,
    `Guests: ${booking.guest_count ?? 'Not specified'}`,
    `Location: ${booking.venue_name || booking.location}`,
    `Preparation: ${new URL(`/admin/events/${booking.id}`, siteUrl).toString()}`,
  ].join('\n');
  let start: Record<string, string>;
  let end: Record<string, string>;
  if (!booking.event_time) {
    const next = new Date(`${booking.event_date}T12:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    start = { date: booking.event_date };
    end = { date: next.toISOString().slice(0, 10) };
  } else {
    const startTime = booking.event_time.slice(0, 5);
    const [hours, minutes] = startTime.split(':').map(Number);
    const duration = settings.default_event_duration_minutes;
    const totalEnd = booking.event_end_time ? Number(booking.event_end_time.slice(0, 2)) * 60 + Number(booking.event_end_time.slice(3, 5)) : hours * 60 + minutes + duration;
    const next = new Date(`${booking.event_date}T12:00:00Z`);
    if (totalEnd <= hours * 60 + minutes || totalEnd >= 1440) next.setUTCDate(next.getUTCDate() + 1);
    start = { dateTime: `${booking.event_date}T${startTime}:00`, timeZone: settings.business_timezone };
    end = { dateTime: `${next.toISOString().slice(0, 10)}T${String(totalEnd % 1440 / 60 | 0).padStart(2, '0')}:${String(totalEnd % 60).padStart(2, '0')}:00`, timeZone: settings.business_timezone };
  }
  return {
    id: eventId(booking.id), summary: `${isCancelled ? 'CANCELLED | ' : ''}${title}`,
    description, location: booking.venue_name || booking.location, start, end,
    reminders: { useDefault: false, overrides: settings.calendar_reminders_minutes.map(minutes => ({ method: 'popup', minutes })) },
  };
}

export async function writeGoogleEvent(access: string, path: string, body: ReturnType<typeof eventBody>, existingOnSelectedCalendar: boolean) {
  const eventPath = `${path}/${encodeURIComponent(body.id)}`;
  if (existingOnSelectedCalendar) return google(access, eventPath, { method: 'PUT', body: JSON.stringify(body) });
  const response = await fetch(`https://www.googleapis.com/calendar/v3/${path}`, {
    method: 'POST', headers: { Authorization: `Bearer ${access}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
  if (response.status === 409) return google(access, eventPath, { method: 'PUT', body: JSON.stringify(body) });
  if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? 'Google Calendar connection needs attention' : 'Calendar request failed');
  return await response.json() as Record<string, unknown>;
}

export async function syncBooking(enquiryId: string, force = false) {
  const client = db();
  const linked = await connection();
  if (!linked?.selected_calendar_id || (!linked.sync_enabled && !force)) return { status: 'DISABLED' };
  const { data: booking, error: bookingError } = await client.from('enquiries')
    .select('id,reference,customer_name,event_type,custom_event_type,event_date,event_time,event_end_time,venue_name,location,guest_count,status')
    .eq('id', enquiryId).maybeSingle();
  if (bookingError || !booking || !['CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(booking.status)) throw new Error('Confirmed event unavailable');
  const { data: setting, error: settingError } = await client.from('business_settings')
    .select('business_timezone,default_event_duration_minutes,calendar_reminders_minutes').limit(1).single();
  if (settingError || !setting) throw new Error('Calendar settings unavailable');
  const { data: mapping } = await client.from('event_calendar_syncs').select('*').eq('enquiry_id', enquiryId).maybeSingle();
  if (booking.status === 'CANCELLED' && !mapping?.google_event_id) {
    await client.from('event_calendar_syncs').upsert({ enquiry_id: enquiryId, sync_status: 'CANCELLED',
      calendar_connection_id: linked.id, last_error: null }, { onConflict: 'enquiry_id' });
    return { status: 'CANCELLED' };
  }
  const path = `calendars/${encodeURIComponent(linked.selected_calendar_id)}/events`;
  const body = eventBody(booking as CalendarBooking, setting as CalendarSettings);
  try {
    const access = await accessToken(linked.refresh_secret_id);
    const id = mapping?.google_event_id || eventId(enquiryId);
    if (mapping?.google_event_id && mapping.calendar_id && mapping.calendar_id !== linked.selected_calendar_id) {
      const oldPath = `calendars/${encodeURIComponent(mapping.calendar_id)}/events/${encodeURIComponent(id)}`;
      await google(access, oldPath, { method: 'PUT', body: JSON.stringify({ ...body,
        summary: `MOVED | ${body.summary}`, description: `${body.description}\n\nMoved to a different GiftHeaven calendar.` }) });
    }
    const remote = await writeGoogleEvent(access, path, body, Boolean(mapping?.google_event_id && mapping.calendar_id === linked.selected_calendar_id));
    const result = { enquiry_id: enquiryId, calendar_connection_id: linked.id, calendar_id: linked.selected_calendar_id,
      google_event_id: id, google_event_url: typeof remote.htmlLink === 'string' ? remote.htmlLink : mapping?.google_event_url || null,
      sync_status: booking.status === 'CANCELLED' ? 'CANCELLED' : 'SYNCED', last_synced_at: new Date().toISOString(), last_error: null };
    const { error: writeError } = await client.from('event_calendar_syncs').upsert(result, { onConflict: 'enquiry_id' });
    if (writeError) throw new Error('Calendar sync status unavailable');
    await client.from('google_calendar_connections').update({ last_successful_sync_at: new Date().toISOString(), last_sync_error: null }).eq('id', linked.id);
    await audit(booking.status === 'CANCELLED' ? 'EVENT_CANCELLED' : mapping?.google_event_id ? 'EVENT_UPDATED' : 'EVENT_SYNCED', enquiryId);
    return { status: result.sync_status, url: result.google_event_url };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to synchronize event';
    await client.from('event_calendar_syncs').upsert({ enquiry_id: enquiryId, calendar_connection_id: linked.id,
      sync_status: 'FAILED', last_error: message.slice(0, 180), updated_at: new Date().toISOString() }, { onConflict: 'enquiry_id' });
    await client.from('google_calendar_connections').update({ last_sync_error: message.slice(0, 180) }).eq('id', linked.id);
    await audit('EVENT_SYNC_FAILED', enquiryId);
    throw new Error(message);
  }
}
