import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog, Feedback } from '../../components/admin/AdminUI';
import { GalleryCategoryField } from '../../components/admin/GalleryCategoryField';
import { deleteGalleryImage, galleryImageUrl, getGalleryImages, saveGalleryImage, uploadGalleryImage, validateGalleryImage } from '../../services/galleryService';
import type { GalleryInput } from '../../services/galleryService';
import type { GalleryImage } from '../../types/database';
import { portfolio } from '../../data/site';
import { applyPortfolioOverrides, getPortfolioOverrides, savePortfolioOverride } from '../../services/portfolioOverrideService';
import type { PortfolioOverride } from '../../services/portfolioOverrideService';

const empty: GalleryInput = { title: '', category: '', description: '', featured: false, display_order: 0 };
const suggestedCategories = ['Birthdays', 'Baby Showers', 'Picnics', 'Backdrops', 'Dinners', 'Milestones', 'Weddings & Engagements', 'Gift Packaging', 'Room Décor'];
export default function ManageGallery() {
  const [items, setItems] = useState<GalleryImage[]>([]);
  const [overrides, setOverrides] = useState<PortfolioOverride[]>([]);
  const [portfolioEditing, setPortfolioEditing] = useState<string | null>(null);
  const [portfolioCategory, setPortfolioCategory] = useState('All');
  const [portfolioForm, setPortfolioForm] = useState<Omit<PortfolioOverride, 'photo_id'>>({ title: '', category: '', description: '' });
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<GalleryInput>(empty);
  const [file, setFile] = useState<File | null>(null);
  const [pendingDelete, setPendingDelete] = useState<GalleryImage | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!portfolioEditing) return;
    const frame = requestAnimationFrame(() => {
      document.getElementById('portfolio-form')?.scrollIntoView({ behavior: 'smooth' });
      document.querySelector<HTMLInputElement>('#portfolio-form input')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [portfolioEditing]);
  useEffect(() => { let active = true; Promise.allSettled([getGalleryImages(), getPortfolioOverrides()]).then(([images, edits]) => {
    if (!active) return;
    if (images.status === 'fulfilled') setItems(images.value);
    if (edits.status === 'fulfilled') setOverrides(edits.value);
    if (images.status === 'rejected' || edits.status === 'rejected') setError('Some gallery images could not be loaded.');
  }).finally(() => { if (active) setLoading(false); }); return () => { active = false; }; }, []);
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
      setMessage(editing ? 'Gallery details updated. Refresh the public gallery to see the change.' : 'Gallery image uploaded. Refresh the public gallery to see it.'); setEditing(saved.id); setFile(null);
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
  const editablePortfolio = applyPortfolioOverrides(portfolio, overrides);
  const portfolioCategories = [...new Set(editablePortfolio.map(item => item.category))].sort();
  const categoryChoices = [...new Set([...suggestedCategories, ...portfolioCategories, ...items.map(item => item.category).filter((value): value is string => Boolean(value))])];
  const filteredPortfolio = portfolioCategory === 'All' ? editablePortfolio : editablePortfolio.filter(item => item.category === portfolioCategory);
  function editPortfolio(id: string) {
    const item = editablePortfolio.find(photo => photo.id === id);
    if (!item) return;
    setPortfolioEditing(id);
    setPortfolioForm({ title: item.title, category: item.category, description: item.description });
    setMessage(''); setError('');
  }
  async function submitPortfolio(event: FormEvent) {
    event.preventDefault();
    if (!portfolioEditing) return;
    const input = { photo_id: portfolioEditing, title: portfolioForm.title.trim(), category: portfolioForm.category.trim(), description: portfolioForm.description.trim() };
    if (!input.title || !input.category || !input.description) { setError('Add a title, category and image description.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const saved = await savePortfolioOverride(input);
      setOverrides(previous => [...previous.filter(item => item.photo_id !== saved.photo_id), saved]);
      setPortfolioCategory(saved.category);
      setMessage('Portfolio photo updated. Refresh the public gallery to see the change.');
    } catch { setError('Unable to save portfolio photo details.'); }
    finally { setBusy(false); }
  }
  return <><div className="admin-page-heading"><div><p className="admin-kicker">Portfolio</p><h1>Gallery</h1><p>Upload and arrange event photographs.</p></div><button className="admin-button" type="button" onClick={startNew}>Upload image</button></div><Feedback message={message} /><Feedback message={error} error />
    <div className="admin-manage-grid"><section className="admin-panel"><h2>Gallery images</h2>{loading ? <div className="admin-state" role="status">Loading gallery…</div> : items.length ? <div className="admin-gallery-grid">{[...items].sort((a,b) => a.display_order - b.display_order).map(item => <article className="admin-gallery-card" key={item.id}><img src={galleryImageUrl(item.storage_path)} alt={item.description || item.title || 'GiftHeaven gallery image'} loading="lazy" /><div><strong>{item.title || 'Untitled image'}</strong><small>{item.category || 'Uncategorized'} · Order {item.display_order}</small>{item.featured && <span className="admin-badge active">Featured</span>}<div className="admin-actions"><button type="button" className="admin-text-button" onClick={() => edit(item)}>Edit</button><button type="button" className="admin-text-button danger-text" onClick={() => setPendingDelete(item)}>Delete</button></div></div></article>)}</div> : <p className="admin-empty">No gallery images yet. Upload the first event photograph.</p>}</section>
      <section className="admin-panel" id="gallery-form"><h2>{editing ? 'Edit image details' : 'Upload image'}</h2><form className="admin-form" onSubmit={event => void submit(event)}>{!editing && <label>Image (JPG, PNG or WebP, up to 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)} required /></label>}<label>Title<input value={form.title ?? ''} onChange={event => setForm(previous => ({ ...previous, title: event.target.value }))} /></label><GalleryCategoryField key={editing ?? 'new'} value={form.category ?? ''} categories={categoryChoices} onChange={value => setForm(previous => ({ ...previous, category: value }))} /><label>Description<textarea rows={3} value={form.description ?? ''} onChange={event => setForm(previous => ({ ...previous, description: event.target.value }))} /></label><label>Display order<input type="number" value={form.display_order} onChange={event => setForm(previous => ({ ...previous, display_order: Number(event.target.value) }))} /></label><label className="admin-check"><input type="checkbox" checked={form.featured} onChange={event => setForm(previous => ({ ...previous, featured: event.target.checked }))} /> Featured</label><button className="admin-button" type="submit" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save Changes' : 'Upload Image'}</button></form></section></div>
    <section className="admin-panel" style={{ marginTop: 'var(--space-6)' }}><h2>Website portfolio photos</h2><p>Change the category and caption of photos already included with the website.</p>
      <label className="admin-form">Show category<select value={portfolioCategory} onChange={event => setPortfolioCategory(event.target.value)}><option value="All">All categories</option>{portfolioCategories.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      {loading ? <div className="admin-state" role="status">Loading portfolio…</div> : <div className="admin-gallery-grid">{filteredPortfolio.map(item => <article className="admin-gallery-card" key={item.id}><img src={item.image} alt={item.description} loading="lazy" /><div><strong>{item.title}</strong><small>{item.category}</small><div className="admin-actions"><button type="button" className="admin-text-button" onClick={() => editPortfolio(item.id)}>Edit category and caption</button></div></div></article>)}</div>}
    </section>
    {portfolioEditing && <section className="admin-panel" id="portfolio-form" style={{ marginTop: 'var(--space-6)' }}><h2>Edit portfolio photo</h2><form className="admin-form" onSubmit={event => void submitPortfolio(event)}><label>Caption<input value={portfolioForm.title} maxLength={120} required onChange={event => setPortfolioForm(previous => ({ ...previous, title: event.target.value }))} /></label><GalleryCategoryField key={portfolioEditing} value={portfolioForm.category} categories={categoryChoices} onChange={value => setPortfolioForm(previous => ({ ...previous, category: value }))} /><label>Image description<textarea rows={3} value={portfolioForm.description} maxLength={500} required onChange={event => setPortfolioForm(previous => ({ ...previous, description: event.target.value }))} /></label><div className="admin-actions"><button className="admin-button" type="submit" disabled={busy}>{busy ? 'Saving…' : 'Save portfolio photo'}</button><button className="admin-text-button" type="button" onClick={() => setPortfolioEditing(null)}>Cancel</button></div></form></section>}
    <ConfirmDialog open={Boolean(pendingDelete)} title="Delete this image?" description="The gallery image and its file will be removed. This cannot be undone." confirmLabel="Delete image" busy={busy} onCancel={() => setPendingDelete(null)} onConfirm={() => void remove()} />
  </>;
}
