import { getSupabase } from '../lib/supabase';

export interface CalendarStatus {
  connected: boolean;
  configured: boolean;
  account?: string;
  calendarId?: string | null;
  calendarName?: string | null;
  syncEnabled?: boolean;
  lastSync?: string | null;
  lastError?: string | null;
}
export interface CalendarOption { id: string; name: string; accessRole: string }
export interface EventCalendarSync {
  enquiry_id: string;
  sync_status: 'PENDING' | 'SYNCED' | 'FAILED' | 'DISABLED' | 'CANCELLED';
  google_event_url: string | null;
  last_synced_at: string | null;
  last_error: string | null;
}

async function call<T>(action: string, extra: Record<string, unknown> = {}): Promise<T> {
  const client = getSupabase();
  if (!client) throw new Error('Calendar service unavailable');
  const { data, error } = await client.functions.invoke('google-calendar', { body: { action, ...extra } });
  if (error || !data || typeof data !== 'object' || 'error' in data) throw new Error('Calendar service unavailable');
  return data as T;
}
export const getCalendarStatus = () => call<CalendarStatus>('status');
export async function startGoogleConnection() {
  const result = await call<{ url: string }>('start');
  const url = new URL(result.url);
  if (url.origin !== 'https://accounts.google.com') throw new Error('Invalid Google connection URL');
  window.location.assign(url.toString());
}
export async function getCalendars() { return (await call<{ calendars: CalendarOption[] }>('calendars')).calendars; }
export const testCalendar = () => call<{ ok: boolean }>('test');
export const saveCalendar = (calendarId: string, syncEnabled: boolean) => call<{ ok: boolean }>('save', { calendarId, syncEnabled });
export const syncCalendarEvent = (enquiryId: string) => call<{ status: string; url?: string }>('sync', { enquiryId });
export const syncUpcomingEvents = () => call<{ synced: number; failed: number; remaining: number }>('sync-all');
export const disconnectCalendar = () => call<{ ok: boolean }>('disconnect');
export async function getEventCalendarSync(enquiryId: string): Promise<EventCalendarSync | null> {
  const client = getSupabase();
  if (!client) throw new Error('Calendar service unavailable');
  const { data, error } = await client.from('event_calendar_syncs')
    .select('enquiry_id,sync_status,google_event_url,last_synced_at,last_error').eq('enquiry_id', enquiryId).maybeSingle();
  if (error) throw new Error('Calendar status unavailable');
  return data as EventCalendarSync | null;
}
