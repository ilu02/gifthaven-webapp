import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog, Feedback } from '../../components/admin/AdminUI';
import { deleteGalleryImage, galleryImageUrl, getGalleryImages, saveGalleryImage, uploadGalleryImage, validateGalleryImage } from '../../services/galleryService';
import type { GalleryInput } from '../../services/galleryService';
import type { GalleryImage } from '../../types/database';

const empty: GalleryInput = { title: '', category: '', description: '', featured: false, display_order: 0 };
export default function ManageGallery() {
  const [items, setItems] = useState<GalleryImage[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<GalleryInput>(empty);
  const [file, setFile] = useState<File | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GalleryImage | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { let active = true; getGalleryImages().then(data => { if (active) setItems(data); }).catch(() => { if (active) setError('Gallery images could not be loaded.'); }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
  function edit(item: GalleryImage) { setEditing(item.id); setFile(null); setForm({ title: item.title, category: item.category, description: item.description, featured: item.featured, display_order: item.display_order }); setMessage(''); setError(''); document.getElementById('gallery-form')?.scrollIntoView({ behavior: 'smooth' }); }
  function startNew() { setEditing(null); setFile(null); setForm(empty); setMessage(''); setError(''); document.getElementById('gallery-form')?.scrollIntoView({ behavior: 'smooth' }); }
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(''); setMessage('');
    if (!editing && !file) { setError('Choose an image to upload.'); return; }
    if (file) { const validation = validateGalleryImage(file); if (validation) { setError(validation); return; } }
    setBusy(true);
    try {
      const input = { ...form, title: form.title?.trim() || null, category: form.category?.trim() || null, description: form.description?.trim() || null, display_order: Number(form.display_order) || 0 };
      const saved = editing ? await saveGalleryImage(input, editing) : await uploadGalleryImage(file!, input);
      setItems(previous => editing ? previous.map(item => item.id === saved.id ? saved : item) : [saved, ...previous]);
      setMessage(editing ? 'Gallery details updated.' : 'Gallery image uploaded.'); setEditing(saved.id); setFile(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to save gallery image.'); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!pendingDelete) return;
    setBusy(true); setError(''); setMessage('');
    try { await deleteGalleryImage(pendingDelete); setItems(previous => previous.filter(item => item.id !== pendingDelete.id)); if (editing === pendingDelete.id) startNew(); setPendingDelete(null); setMessage('Gallery image deleted.'); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to delete gallery image.'); setPendingDelete(null); }
    finally { setBusy(false); }
  }
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Portfolio</p><h1>Gallery</h1><p>Upload and arrange event photographs.</p></div><button className="admin-button" type="button" onClick={startNew}>Upload image</button></div><Feedback message={message} /><Feedback message={error} error />
    <div className="admin-manage-grid"><section className="admin-panel"><h2>Gallery images</h2>{loading ? <div className="admin-state" role="status">Loading gallery…</div> : items.length ? <div className="admin-gallery-grid">{[...items].sort((a,b) => a.display_order - b.display_order).map(item => <article className="admin-gallery-card" key={item.id}><img src={galleryImageUrl(item.storage_path)} alt={item.description || item.title || 'GiftHeaven gallery image'} loading="lazy" /><div><strong>{item.title || 'Untitled image'}</strong><small>{item.category || 'Uncategorized'} · Order {item.display_order}</small>{item.featured && <span className="admin-badge active">Featured</span>}<div className="admin-actions"><button type="button" className="admin-text-button" onClick={() => edit(item)}>Edit</button><button type="button" className="admin-text-button danger-text" onClick={() => setPendingDelete(item)}>Delete</button></div></div></article>)}</div> : <p className="admin-empty">No gallery images yet. Upload the first event photograph.</p>}</section>
      <section className="admin-panel" id="gallery-form"><h2>{editing ? 'Edit image details' : 'Upload image'}</h2><form className="admin-form" onSubmit={event => void submit(event)}>{!editing && <label>Image (JPG, PNG or WebP, up to 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)} required /></label>}<label>Title<input value={form.title ?? ''} onChange={event => setForm(previous => ({ ...previous, title: event.target.value }))} /></label><label>Category<input list="gallery-categories" value={form.category ?? ''} onChange={event => setForm(previous => ({ ...previous, category: event.target.value }))} /><datalist id="gallery-categories">{['Birthdays','Dinners','Picnics','Baby Showers','Room Décor','Backdrops'].map(value => <option key={value} value={value} />)}</datalist></label><label>Description<textarea rows={3} value={form.description ?? ''} onChange={event => setForm(previous => ({ ...previous, description: event.target.value }))} /></label><label>Display order<input type="number" value={form.display_order} onChange={event => setForm(previous => ({ ...previous, display_order: Number(event.target.value) }))} /></label><label className="admin-check"><input type="checkbox" checked={form.featured} onChange={event => setForm(previous => ({ ...previous, featured: event.target.checked }))} /> Featured</label><button className="admin-button" type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save Changes' : 'Upload Image'}</button></form></section></div>
    <ConfirmDialog open={Boolean(pendingDelete)} title="Delete this image?" description="The gallery image and its file will be removed. This cannot be undone." confirmLabel="Delete image" busy={busy} onCancel={() => setPendingDelete(null)} onConfirm={() => void remove()} />
  </>;
}
