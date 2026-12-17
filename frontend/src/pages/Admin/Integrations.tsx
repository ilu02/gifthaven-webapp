import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { disconnectCalendar, getCalendarStatus, getCalendars, saveCalendar, startGoogleConnection, syncUpcomingEvents, testCalendar } from '../../services/googleCalendarService';
import type { CalendarOption, CalendarStatus } from '../../services/googleCalendarService';
import { ConfirmDialog } from '../../components/admin/AdminUI';

export default function Integrations() {
  const [params] = useSearchParams();
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [calendars, setCalendars] = useState<CalendarOption[]>([]);
  const [selected, setSelected] = useState('');
  const [auto, setAuto] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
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
  return <div className="admin-settings admin-integrations"><header className="admin-page-header"><div><p className="eyebrow">Settings / Integrations</p><h1>Google Calendar</h1><p>Keep confirmed bookings visible in the business calendar.</p></div></header>
    <Link to="/admin/settings">← Business settings</Link>
    <section className="admin-settings-section" aria-labelledby="calendar-heading"><h2 id="calendar-heading">Calendar connection</h2>
      {loading ? <p role="status">Loading calendar settings…</p> : <>
        <p className="calendar-connection-state"><strong>Status</strong><span className={`admin-badge${status?.connected ? ' active' : ' inactive'}`}>{status?.connected ? 'Connected' : 'Not connected'}</span></p>
        {!status?.configured && <p role="status">Google Calendar needs server configuration before it can connect.</p>}
        {status?.connected ? <>
          <dl className="calendar-summary"><div><dt>Google account</dt><dd>{status.account}</dd></div><div><dt>Business calendar</dt><dd>{status.calendarName || 'Choose a calendar below'}</dd></div><div><dt>Automatic sync</dt><dd>{status.syncEnabled ? 'On' : 'Off'}</dd></div><div><dt>Last successful sync</dt><dd>{status.lastSync ? new Date(status.lastSync).toLocaleString() : 'Not yet synced'}</dd></div></dl>
          {status.lastError && <p role="alert">Calendar connection needs attention. Reconnect or retry.</p>}
          <div className="admin-settings-grid"><label>Business calendar
            <select value={selected} disabled={busy} onChange={event => setSelected(event.target.value)}><option value="">Select a writable calendar</option>{calendars.map(item => <option key={item.id} value={item.id}>{item.name} ({item.accessRole})</option>)}</select>
          </label><label className="calendar-switch"><input type="checkbox" checked={auto} disabled={busy} onChange={event => setAuto(event.target.checked)} /> Automatically sync confirmed events</label></div>
          <div className="admin-actions">
            <button type="button" className="admin-button" disabled={busy || !selected} onClick={() => void run(() => saveCalendar(selected, auto), 'Calendar settings saved.')}>Save calendar</button>
            <button type="button" className="admin-button secondary" disabled={busy} onClick={() => void run(testCalendar, 'Google Calendar connection is working.')}>Test connection</button>
            <button type="button" className="admin-button secondary" disabled={busy || !status.calendarId} onClick={() => void run(async () => { const result = await syncUpcomingEvents(); return `${result.synced} upcoming events synchronized; ${result.failed} need attention; ${result.remaining ?? 0} remain for another run.`; }, 'Upcoming events synchronized.')}>Sync upcoming events</button>
            <button type="button" className="admin-button secondary" disabled={busy} onClick={() => void run(startGoogleConnection, 'Opening Google connection…')}>Reconnect</button>
            <button type="button" className="admin-button secondary" disabled={busy} onClick={() => setConfirmDisconnect(true)}>Disconnect</button>
          </div>
        </> : <button type="button" className="admin-button" disabled={busy || !status?.configured} onClick={() => void run(startGoogleConnection, 'Opening Google connection…')}>Connect Google Calendar</button>}
      </>}
      {busy && <p role="status">Working with Google Calendar…</p>}{message && <p role="status">{message}</p>}{error && <p role="alert">{error}</p>}
    </section>
    <ConfirmDialog open={confirmDisconnect} title="Disconnect Google Calendar?" description="Existing calendar events will remain, and future synchronization will stop." confirmLabel="Disconnect calendar" busy={busy} onCancel={() => setConfirmDisconnect(false)} onConfirm={() => { setConfirmDisconnect(false); void run(disconnectCalendar, 'Google Calendar disconnected.'); }} />
  </div>;
}
