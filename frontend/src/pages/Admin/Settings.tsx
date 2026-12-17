import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { FormEvent } from 'react';
import { useBusinessSettings } from '../../context/BusinessSettingsContext';
import { saveBusinessSettings } from '../../services/businessSettingsService';
import type { BusinessSettings } from '../../services/businessSettingsService';

const fields: { title: string; entries: { key: keyof BusinessSettings; label: string; kind?: string }[] }[] = [
  { title: 'Business Information', entries: [{ key: 'business_name', label: 'Business Name' }, { key: 'tagline', label: 'Tagline' }, { key: 'address', label: 'Address' }] },
  { title: 'Contact Information', entries: [{ key: 'phone', label: 'Phone', kind: 'tel' }, { key: 'whatsapp', label: 'WhatsApp', kind: 'tel' }, { key: 'email', label: 'Email', kind: 'email' }] },
  { title: 'Social Media', entries: [{ key: 'instagram_url', label: 'Instagram', kind: 'url' }, { key: 'tiktok_url', label: 'TikTok', kind: 'url' }, { key: 'facebook_url', label: 'Facebook', kind: 'url' }] },
  { title: 'Quotation Settings', entries: [{ key: 'default_currency', label: 'Default Currency' }, { key: 'quotation_terms', label: 'Quotation Terms', kind: 'textarea' }] },
  { title: 'Payment Settings', entries: [{ key: 'payment_instructions', label: 'Payment Instructions', kind: 'textarea' }] },
];
function validUrl(value: string) { if (!value) return true; try { return new URL(value).protocol === 'https:'; } catch { return false; } }

export default function Settings() {
  const { settings, loading, error, refresh } = useBusinessSettings();
  const [draft, setDraft] = useState<BusinessSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const form = draft ?? settings;
  function change(key: keyof BusinessSettings, value: string | number) { setDraft({ ...form, [key]: value }); setMessage(''); }
  async function save(event: FormEvent) {
    event.preventDefault(); setMessage('');
    let validTimezone = true;
    try { new Intl.DateTimeFormat('en', { timeZone: form.business_timezone }); } catch { validTimezone = false; }
    if (!form.business_name.trim() || !/^[A-Z]{3}$/.test(form.default_currency) || ![form.instagram_url, form.tiktok_url, form.facebook_url].every(validUrl) || (form.default_deposit_type === 'PERCENT' && form.default_deposit_value > 100) || !validTimezone || form.default_event_duration_minutes < 15 || form.default_event_duration_minutes > 1440 || form.calendar_reminders_minutes.length > 5) { setMessage('Check the business details, calendar time zone, duration and reminders.'); return; }
    setSaving(true);
    try { await saveBusinessSettings(form); await refresh(); setDraft(null); setMessage('Settings saved.'); }
    catch { setMessage('Unable to save changes.'); }
    finally { setSaving(false); }
  }
  return <div className="admin-settings"><header className="admin-page-header"><div><p className="eyebrow">Configuration</p><h1>Business settings</h1><p>Manage the details shown to customers across the website.</p></div></header>
    {loading ? <p role="status">Loading settings…</p> : error && !draft ? <p role="alert">Unable to load saved settings. Apply the settings migration, then <button type="button" onClick={() => void refresh()}>retry</button>.</p> :
      <form onSubmit={event => void save(event)}>{fields.map(section => <section key={section.title} className="admin-settings-section"><h2>{section.title}</h2><div className="admin-settings-grid">{section.entries.map(field => <label key={field.key}>{field.label}{field.kind === 'textarea' ? <textarea value={String(form[field.key])} maxLength={5000} onChange={event => change(field.key, event.target.value)} /> : <input type={field.kind ?? 'text'} value={String(form[field.key])} maxLength={field.key === 'default_currency' ? 3 : 500} onChange={event => change(field.key, event.target.value)} />}</label>)}</div></section>)}
        <section className="admin-settings-section"><h2>Default Deposit</h2><div className="admin-settings-grid"><label>Type<select value={form.default_deposit_type} onChange={event => change('default_deposit_type', event.target.value)}><option value="NONE">None</option><option value="PERCENT">Percentage</option><option value="FIXED">Fixed amount</option></select></label><label>Value<input type="number" min="0" max={form.default_deposit_type === 'PERCENT' ? 100 : undefined} step="0.01" value={form.default_deposit_value} onChange={event => change('default_deposit_value', Number(event.target.value))} /></label></div></section>
        <section className="admin-settings-section"><h2>Website Settings</h2><p>The public site URL is configured in deployment environment variables.</p></section>
        <section className="admin-settings-section"><h2>Google Calendar defaults</h2><p>Choose the business time zone, a fallback duration when an event has a start time but no end time, and reminder offsets.</p><div className="admin-settings-grid">
          <label>Business time zone<input value={form.business_timezone} onChange={event => change('business_timezone', event.target.value)} /></label>
          <label>Default event duration in minutes<input type="number" min="15" max="1440" value={form.default_event_duration_minutes} onChange={event => change('default_event_duration_minutes', Number(event.target.value))} /></label>
          <fieldset><legend>Calendar popup reminders</legend>{[[10080, '7 days before'], [1440, '1 day before'], [120, '2 hours before'], [60, '1 hour before']] .map(([minutes, label]) => <label key={minutes}><input type="checkbox" checked={form.calendar_reminders_minutes.includes(Number(minutes))} onChange={event => setDraft({ ...form, calendar_reminders_minutes: event.target.checked ? [...form.calendar_reminders_minutes, Number(minutes)].sort((a,b) => b-a) : form.calendar_reminders_minutes.filter(value => value !== minutes) })} />{label}</label>)}</fieldset>
        </div><Link to="/admin/settings/integrations">Manage Google Calendar integration →</Link></section>
        <button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button>{message && <p role="status">{message}</p>}
      </form>}
  </div>;
}
