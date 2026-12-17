import { eventBody, eventId, writeGoogleEvent } from './googleCalendar.ts';
import type { CalendarBooking, CalendarSettings } from './googleCalendar.ts';

const enquiryId = '12345678-1234-4234-8234-123456789abc';
const booking: CalendarBooking = {
  id: enquiryId, reference: 'GH-E-2099-000123', customer_name: 'Synthetic Customer',
  event_type: 'Dinner', custom_event_type: null, event_date: '2099-10-24',
  event_time: '18:00', event_end_time: null, venue_name: 'Synthetic Venue',
  location: 'Lusaka', guest_count: 20, status: 'CONFIRMED',
};
const settings: CalendarSettings = { business_timezone: 'Africa/Lusaka',
  default_event_duration_minutes: 180, calendar_reminders_minutes: [10080, 1440, 120] };
function assert(condition: unknown, message: string) { if (!condition) throw new Error(message); }

Deno.test('calendar event ID is stable and Google-compatible', () => {
  const id = eventId(enquiryId);
  assert(id === 'gh12345678123442348234123456789abc', 'unexpected deterministic ID');
  assert(/^[0-9a-v]{5,1024}$/.test(id), 'invalid Google event ID');
});
Deno.test('timed event preserves Lusaka wall time and safe information', () => {
  const event = eventBody(booking, settings);
  assert(event.start.dateTime === '2099-10-24T18:00:00', 'start time changed');
  assert(event.end.dateTime === '2099-10-24T21:00:00', 'default duration changed');
  assert(event.start.timeZone === 'Africa/Lusaka', 'timezone omitted');
  assert(event.reminders.overrides.length === 3, 'reminders omitted');
  const text = JSON.stringify(event);
  assert(!text.includes('tracking_token') && !text.includes('quotation_token') && !text.includes('supplier'), 'private fields leaked');
});
Deno.test('date-only event stays all day and cancellation keeps its stable ID', () => {
  const untimed = eventBody({ ...booking, event_time: null }, settings);
  assert(untimed.start.date === '2099-10-24' && untimed.end.date === '2099-10-25', 'all-day dates wrong');
  const cancelled = eventBody({ ...booking, status: 'CANCELLED' }, settings);
  assert(cancelled.id === untimed.id && cancelled.summary.startsWith('CANCELLED |'), 'cancelled event changed ID');
});
Deno.test('explicit overnight end time uses the following day', () => {
  const event = eventBody({ ...booking, event_end_time: '01:30' }, settings);
  assert(event.end.dateTime === '2099-10-25T01:30:00', 'overnight end time wrong');
});
Deno.test('retry after ambiguous insert updates the same Google event', async () => {
  const original = globalThis.fetch;
  const stored = new Map<string, unknown>();
  let inserts = 0;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    const payload = JSON.parse(String(init?.body)) as { id: string };
    if (init?.method === 'POST') {
      inserts++;
      if (stored.has(payload.id)) return Response.json({ error: 'exists' }, { status: 409 });
    }
    assert(url.includes('calendar/v3/calendars/'), 'unexpected request target');
    stored.set(payload.id, payload);
    return Response.json({ id: payload.id, htmlLink: 'https://calendar.google.com/calendar/event?eid=synthetic' });
  };
  try {
    const body = eventBody(booking, settings);
    await writeGoogleEvent('synthetic-access', 'calendars/synthetic/events', body, false);
    await writeGoogleEvent('synthetic-access', 'calendars/synthetic/events', body, false);
    await writeGoogleEvent('synthetic-access', 'calendars/synthetic/events', body, true);
    assert(inserts === 2 && stored.size === 1, 'retry created a duplicate');
  } finally { globalThis.fetch = original; }
});
