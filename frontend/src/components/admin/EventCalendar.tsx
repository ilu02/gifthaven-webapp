import { useEffect, useState } from 'react';
import { getCalendarStatus, getEventCalendarSync, syncCalendarEvent } from '../../services/googleCalendarService';
import type { CalendarStatus, EventCalendarSync } from '../../services/googleCalendarService';

export default function EventCalendar({ enquiryId }: { enquiryId: string }) {
  const [connection, setConnection] = useState<CalendarStatus | null>(null);
  const [sync, setSync] = useState<EventCalendarSync | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { let active = true; Promise.all([getCalendarStatus(), getEventCalendarSync(enquiryId)])
    .then(([linked, item]) => { if (active) { setConnection(linked); setSync(item); } })
    .catch(() => { if (active) setError('Calendar status unavailable.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, [enquiryId]);
  async function perform() { setBusy(true); setError(''); try { await syncCalendarEvent(enquiryId); setSync(await getEventCalendarSync(enquiryId)); }
    catch { setError('Unable to synchronize this event. Please retry.'); } finally { setBusy(false); } }
  return <section className="admin-panel"><h2>Google Calendar</h2>
    <p role="status">{loading ? 'Loading calendar status…' : !connection?.connected ? 'Not connected' : !connection.calendarId ? 'Choose a calendar in Settings' : sync?.sync_status === 'SYNCED' ? 'Synced' : sync?.sync_status === 'CANCELLED' ? 'Cancellation synced' : sync?.sync_status === 'FAILED' ? 'Sync failed' : sync?.sync_status === 'PENDING' ? 'Pending sync' : 'Not synced'}</p>
    {sync?.last_synced_at && <p>Last sync: {new Date(sync.last_synced_at).toLocaleString()}</p>}
    {sync?.google_event_url && <a href={sync.google_event_url} target="_blank" rel="noopener noreferrer">Open in Google Calendar ↗</a>}
    {connection?.calendarId && <button type="button" disabled={busy} onClick={() => void perform()}>{busy ? 'Synchronizing…' : sync?.sync_status === 'FAILED' ? 'Retry sync' : sync?.google_event_url ? 'Sync now' : 'Add to Google Calendar'}</button>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
