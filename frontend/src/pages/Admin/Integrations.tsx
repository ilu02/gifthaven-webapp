import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { disconnectCalendar, getCalendarStatus, getCalendars, saveCalendar, startGoogleConnection, syncUpcomingEvents, testCalendar } from '../../services/googleCalendarService';
import type { CalendarOption, CalendarStatus } from '../../services/googleCalendarService';

export default function Integrations() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [calendars, setCalendars] = useState<CalendarOption[]>([]);
  const [selected, setSelected] = useState('');
  const [auto, setAuto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(params.get('google') === 'connected' ? 'Google account connected. Select a calendar to finish setup.' : params.get('google') === 'failed' ? 'Unable to connect Google Calendar. Please try again.' : '');
  const [error, setError] = useState('');
  async function refresh() {
    const next = await getCalendarStatus();
    setStatus(next); setSelected(next.calendarId || ''); setAuto(Boolean(next.syncEnabled));
    if (next.connected) setCalendars(await getCalendars()); else setCalendars([]);
  }
  useEffect(() => { let active = true; getCalendarStatus().then(async next => {
    if (!active) return;
    setStatus(next); setSelected(next.calendarId || ''); setAuto(Boolean(next.syncEnabled));
    if (next.connected) setCalendars(await getCalendars());
  }).catch(() => { if (active) setError('Unable to load Google Calendar settings.'); })
    .finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  async function run(work: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setMessage('');
    try { const result = await work(); await refresh(); setMessage(typeof result === 'string' ? result : success); }
    catch { setError('Unable to complete the Google Calendar action. Check the connection and try again.'); }
    finally { setBusy(false); }
  }
  return <div className="admin-settings"><header className="admin-page-header"><div><p className="eyebrow">Settings / Integrations</p><h1>Google Calendar</h1><p>Keep confirmed bookings visible in the business calendar.</p></div></header>
    <Link to="/admin/settings">← Business settings</Link>
    <section className="admin-settings-section" aria-labelledby="calendar-heading"><h2 id="calendar-heading">Calendar connection</h2>
      {loading ? <p role="status">Loading calendar settings…</p> : <>
        <p><strong>Status:</strong> {status?.connected ? 'Connected' : 'Not connected'}</p>
        {!status?.configured && <p role="status">Google Calendar needs server configuration before it can connect.</p>}
        {status?.connected ? <>
          <p><strong>Google account:</strong> {status.account}</p>
          <p><strong>Selected calendar:</strong> {status.calendarName || 'Choose a calendar below'}</p>
          <p><strong>Automatic sync:</strong> {status.syncEnabled ? 'On' : 'Off'}</p>
          <p><strong>Last successful sync:</strong> {status.lastSync ? new Date(status.lastSync).toLocaleString() : 'Not yet synced'}</p>
          {status.lastError && <p role="alert">Calendar connection needs attention. Reconnect or retry.</p>}
          <div className="admin-settings-grid"><label>Business calendar
            <select value={selected} disabled={busy} onChange={event => setSelected(event.target.value)}><option value="">Select a writable calendar</option>{calendars.map(item => <option key={item.id} value={item.id}>{item.name} ({item.accessRole})</option>)}</select>
          </label><label className="calendar-switch"><input type="checkbox" checked={auto} disabled={busy} onChange={event => setAuto(event.target.checked)} /> Automatically sync confirmed events</label></div>
          <div className="admin-actions">
            <button type="button" disabled={busy || !selected} onClick={() => void run(() => saveCalendar(selected, auto), 'Calendar settings saved.')}>Save calendar</button>
            <button type="button" disabled={busy} onClick={() => void run(testCalendar, 'Google Calendar connection is working.')}>Test connection</button>
            <button type="button" disabled={busy || !status.calendarId} onClick={() => void run(async () => { const result = await syncUpcomingEvents(); return `${result.synced} upcoming events synchronized; ${result.failed} need attention; ${result.remaining ?? 0} remain for another run.`; }, 'Upcoming events synchronized.')}>Sync upcoming events</button>
            <button type="button" disabled={busy} onClick={() => void run(startGoogleConnection, 'Opening Google connection…')}>Reconnect</button>
            <button type="button" disabled={busy} onClick={() => { if (window.confirm('Disconnect Google Calendar? Existing calendar events will remain, and future synchronization will stop.')) void run(disconnectCalendar, 'Google Calendar disconnected.'); }}>Disconnect</button>
          </div>
        </> : <button type="button" disabled={busy || !status?.configured} onClick={() => void run(startGoogleConnection, 'Opening Google connection…')}>Connect Google Calendar</button>}
      </>}
      {busy && <p role="status">Working with Google Calendar…</p>}{message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
    </section>
  </div>;
}
