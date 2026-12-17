import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Feedback } from '../../components/admin/AdminUI';
import { getAdminServices, saveService } from '../../services/adminService';
import type { ServiceInput } from '../../services/adminService';
import type { Service } from '../../types/database';

const empty: ServiceInput = { name: '', slug: '', description: '', image_url: '', active: true, display_order: 0 };
function slugify(value: string) { return value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
export default function ManageServices() {
  const [items, setItems] = useState<Service[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<ServiceInput>(empty);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => { let active = true; getAdminServices().then(data => { if (active) setItems(data); }).catch(() => { if (active) setError('Services could not be loaded.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  function startEdit(item: Service) { setEditing(item.id); setForm({ name: item.name, slug: item.slug, description: item.description, image_url: item.image_url, active: item.active, display_order: item.display_order }); setMessage(''); setError(''); }
  function startNew() { setEditing(null); setForm(empty); setMessage(''); setError(''); document.getElementById('service-form')?.scrollIntoView({ behavior: 'smooth' }); }
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    if (!form.name.trim()) { setError('Enter a service name.'); return; }
    if (!form.slug.trim()) { setError('Enter a service slug.'); return; }
    setBusy(true);
    try {
      const saved = await saveService({ ...form, name: form.name.trim(), slug: slugify(form.slug), description: form.description?.trim() || null, image_url: form.image_url?.trim() || null, display_order: Number(form.display_order) || 0 }, editing ?? undefined);
      setItems(previous => editing ? previous.map(item => item.id === saved.id ? saved : item) : [...previous, saved]);
      setMessage(editing ? 'Service updated.' : 'Service created.'); setEditing(saved.id);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save service.'); }
    finally { setBusy(false); }
  }
  async function toggle(item: Service) {
    setBusy(true); setError(''); setMessage('');
    try { const saved = await saveService({ name: item.name, slug: item.slug, description: item.description, image_url: item.image_url, active: !item.active, display_order: item.display_order }, item.id); setItems(previous => previous.map(row => row.id === saved.id ? saved : row)); if (editing === item.id) setForm(previous => ({ ...previous, active: saved.active })); setMessage(saved.active ? 'Service activated.' : 'Service deactivated.'); }
    catch { setError('Unable to change service availability.'); }
    finally { setBusy(false); }
  }
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Offerings</p><h1>Services</h1><p>Keep public service choices current and in order.</p></div><button type="button" className="admin-button" onClick={startNew}>Add service</button></div><Feedback message={message} /><Feedback message={error} error />
    <div className="admin-manage-grid"><section className="admin-panel"><h2>All services</h2>{loading ? <div className="admin-state" role="status">Loading services…</div> : items.length ? <div className="admin-manage-list">{[...items].sort((a,b) => a.display_order - b.display_order).map(item => <div className="admin-manage-row" key={item.id}><div><strong>{item.name}</strong><small>{item.slug} · Order {item.display_order}</small></div><span className={`admin-badge ${item.active ? 'active' : 'inactive'}`}>{item.active ? 'Active' : 'Inactive'}</span><button type="button" className="admin-text-button" onClick={() => startEdit(item)}>Edit</button><button type="button" className="admin-text-button" disabled={busy} onClick={() => void toggle(item)}>{item.active ? 'Deactivate' : 'Activate'}</button></div>)}</div> : <p className="admin-empty">No services available.</p>}</section>
      <section className="admin-panel" id="service-form"><h2>{editing ? 'Edit service' : 'Create service'}</h2><form className="admin-form" onSubmit={event => void submit(event)}><label>Name<input value={form.name} maxLength={120} onChange={event => setForm(previous => ({ ...previous, name: event.target.value, slug: !editing && (!previous.slug || previous.slug === slugify(previous.name)) ? slugify(event.target.value) : previous.slug }))} required /></label><label>Slug<input value={form.slug} onChange={event => setForm(previous => ({ ...previous, slug: event.target.value }))} required pattern="[a-z0-9-]+" /></label><label>Description<textarea rows={3} value={form.description ?? ''} onChange={event => setForm(previous => ({ ...previous, description: event.target.value }))} /></label><label>Image URL<input type="url" value={form.image_url ?? ''} onChange={event => setForm(previous => ({ ...previous, image_url: event.target.value }))} placeholder="https://…" /></label><label>Display order<input type="number" value={form.display_order} onChange={event => setForm(previous => ({ ...previous, display_order: Number(event.target.value) }))} /></label><label className="admin-check"><input type="checkbox" checked={form.active} onChange={event => setForm(previous => ({ ...previous, active: event.target.checked }))} /> Active on public site</label><button className="admin-button" type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save Changes' : 'Create Service'}</button></form></section></div></>;
}
