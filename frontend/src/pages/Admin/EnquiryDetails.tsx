import { label } from '../../types/operations';
import EventOperations from '../../components/admin/EventOperations';
import EventCalendar from '../../components/admin/EventCalendar';
import { getEventTasks } from '../../services/taskService';
import CustomerUpdates from '../../components/admin/CustomerUpdates';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmDialog, Feedback, ImageModal, StatusBadge, enquiryStatuses, formatDate } from '../../components/admin/AdminUI';
import { getEnquiryById, updateEnquiryStatus, updateEventSchedule } from '../../services/adminService';
import { createInspirationSignedUrl } from '../../services/storageService';
import { createQuotation, getQuotationByEnquiry } from '../../services/quotationService';
import { createEnquiryNote, deleteEnquiryNote, getEnquiryNotes, updateEnquiryNote } from '../../services/noteService';
import QuotationStatusBadge from '../../components/admin/QuotationStatusBadge';
import { formatCurrency, formatEventDate, formatTimestamp } from '../../utils/format';
import type { EnquiryNote, Quotation } from '../../types/quotation';
import { useNavigate } from 'react-router-dom';
import type { Enquiry, EnquiryStatus, InspirationImage, Service } from '../../types/database';

function Detail({ label, value }: { label: string; value: string | number | null | undefined }) {
  return <div className="admin-detail"><dt>{label}</dt><dd>{value || 'Not provided'}</dd></div>;
}
function waLink(value: string): string | null {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 10) digits = `260${digits.slice(1)}`;
  if (digits.length < 9 || digits.length > 15) return null;
  return `https://wa.me/${digits}`;
}
export default function EnquiryDetails() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [enquiry, setEnquiry] = useState<Enquiry | null>(null);
  const [editingSchedule, setEditingSchedule] = useState(false);
  const [schedule, setSchedule] = useState<Pick<Enquiry, 'event_date' | 'event_time' | 'event_end_time' | 'venue_name' | 'location' | 'guest_count'> | null>(null);
  const [selectedServices, setSelectedServices] = useState<Service[]>([]);
  const [images, setImages] = useState<InspirationImage[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [imageError, setImageError] = useState('');
  const [preview, setPreview] = useState<string | null>(null);
  const [status, setStatus] = useState<EnquiryStatus>('NEW');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [incomplete, setIncomplete] = useState(0);
  async function requestCompletion() {
    setBusy(true); setError('');
    try { const tasks = await getEventTasks(id); setIncomplete(tasks.filter(t => t.status !== 'DONE').length); setConfirmComplete(true); }
    catch { setError('Unable to check incomplete tasks. Please try again.'); }
    finally { setBusy(false); }
  }
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [quotation, setQuotation] = useState<Quotation | null>(null);
  const [notes, setNotes] = useState<EnquiryNote[]>([]);
  const [noteInput, setNoteInput] = useState('');
  const [editingNote, setEditingNote] = useState<string | null>(null);
  const [notesBusy, setNotesBusy] = useState(false);
  const [notesError, setNotesError] = useState('');
  const [deleteNoteId, setDeleteNoteId] = useState<string | null>(null);
  const [extrasLoading, setExtrasLoading] = useState(true);
  const [extrasError, setExtrasError] = useState('');
  useEffect(() => {
    let active = true;
    getEnquiryById(id).then(async data => {
      if (!active) return;
      setEnquiry(data.enquiry); setSelectedServices(data.selectedServices); setImages(data.inspirationImages); setStatus(data.enquiry.status);
      if (data.inspirationImages.length) {
        const settled = await Promise.allSettled(data.inspirationImages.map(image => createInspirationSignedUrl(image.storage_path)));
        if (!active) return;
        const urls: Record<string, string> = {};
        settled.forEach((result, index) => { if (result.status === 'fulfilled') urls[data.inspirationImages[index].id] = result.value; });
        setSignedUrls(urls);
        if (settled.some(result => result.status === 'rejected')) setImageError('Some inspiration images could not be opened. Reload to try again.');
      }
    }).catch(() => { if (active) setError('This enquiry could not be loaded.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  useEffect(() => {
    let active = true;
    Promise.all([getQuotationByEnquiry(id), getEnquiryNotes(id)]).then(([quote, loadedNotes]) => { if (active) { setQuotation(quote); setNotes(loadedNotes); } }).catch(() => { if (active) setExtrasError('Quotation or internal notes could not be loaded. Reload to try again.'); }).finally(() => { if (active) setExtrasLoading(false); });
    return () => { active = false; };
  }, [id]);
  async function makeQuotation() {
    setBusy(true); setError('');
    try { const quote = await createQuotation(id); navigate(`/admin/quotations/${quote.id}`); }
    catch { setError('Unable to create quotation. Please try again.'); }
    finally { setBusy(false); }
  }
  async function saveNote() {
    if (!noteInput.trim()) { setNotesError('Please enter an internal note.'); return; }
    setNotesBusy(true); setNotesError('');
    try { const saved = editingNote ? await updateEnquiryNote(editingNote, noteInput) : await createEnquiryNote(id, noteInput); setNotes(current => editingNote ? current.map(note => note.id === saved.id ? saved : note) : [saved, ...current]); setEditingNote(null); setNoteInput(''); }
    catch { setNotesError('Unable to save internal note.'); }
    finally { setNotesBusy(false); }
  }
  async function removeNote() {
    if (!deleteNoteId) return;
    setNotesBusy(true); setNotesError('');
    try { await deleteEnquiryNote(deleteNoteId); setNotes(current => current.filter(note => note.id !== deleteNoteId)); setDeleteNoteId(null); }
    catch { setNotesError('Unable to delete internal note.'); }
    finally { setNotesBusy(false); }
  }
  async function saveStatus() {
    if (!enquiry) return;
    setBusy(true); setError(''); setMessage('');
    try { const updated = await updateEnquiryStatus(enquiry.id, status); setEnquiry(updated); setMessage('Enquiry status updated.'); setConfirmCancel(false); setConfirmComplete(false); }
    catch { setError('Unable to update status. Please try again.'); }
    finally { setBusy(false); }
  }
  async function saveSchedule() {
    if (!enquiry || !schedule) return;
    setBusy(true); setError('');
    try { const updated = await updateEventSchedule(enquiry.id, schedule); setEnquiry(updated); setEditingSchedule(false); setMessage('Event details saved. Calendar synchronization queued.'); }
    catch { setError('Unable to update event details.'); }
    finally { setBusy(false); }
  }
  if (loading || extrasLoading) return <div className="admin-state" role="status">Loading enquiry, quotation and notes…</div>;
  if (!enquiry) return <><Feedback message={error || 'Enquiry not found.'} error /><Link to="/admin/enquiries">← Back to enquiries</Link></>;
  const whatsapp = enquiry.whatsapp ? waLink(enquiry.whatsapp) : null;
  const phone = waLink(enquiry.phone);
  return <><div className="admin-page-heading"><div><Link className="admin-back-link" to="/admin/enquiries">← All enquiries</Link><p className="admin-kicker">{['CONFIRMED','COMPLETED','CANCELLED'].includes(enquiry.status) ? 'Event preparation' : 'Event enquiry'}</p><h1>{enquiry.customer_name}</h1><p>{enquiry.custom_event_type || enquiry.event_type} · {formatDate(enquiry.event_date)}</p>{['CONFIRMED','COMPLETED','CANCELLED'].includes(enquiry.status) && <p>Operations: {label(enquiry.operational_status)}</p>}</div><StatusBadge status={enquiry.status} /></div>
    <Feedback message={message} /><Feedback message={error} error /><Feedback message={extrasError} error />
    <div className="admin-detail-grid"><div><section className="admin-panel"><h2>Customer details</h2>{enquiry.customer_id && <Link to={`/admin/customers/${enquiry.customer_id}`}>View customer history →</Link>}<dl className="admin-definition-grid"><Detail label="Full name" value={enquiry.customer_name} /><Detail label="Phone" value={enquiry.phone} /><Detail label="WhatsApp" value={enquiry.whatsapp} /><Detail label="Email" value={enquiry.email} /></dl><div className="admin-actions">{phone && <a className="admin-button secondary" href={`tel:+${phone.split('/').pop()}`}>Call customer</a>}{whatsapp && <a className="admin-button secondary" href={`${whatsapp}?text=${encodeURIComponent(`Hi ${enquiry.customer_name}, this is GiftHeaven regarding your event enquiry.`)}`} target="_blank" rel="noreferrer">Contact on WhatsApp</a>}{enquiry.email && <a className="admin-button secondary" href={`mailto:${enquiry.email}`}>Email customer</a>}</div></section>
      <section className="admin-panel"><h2>Event details</h2><dl className="admin-definition-grid"><Detail label="Event type" value={enquiry.custom_event_type || enquiry.event_type} /><Detail label="Date" value={formatDate(enquiry.event_date)} /><Detail label="Starting time" value={enquiry.event_time} /><Detail label="End time" value={enquiry.event_end_time} /><Detail label="Location" value={enquiry.location} /><Detail label="Venue name" value={enquiry.venue_name} /><Detail label="Venue type" value={enquiry.venue_type} /><Detail label="Guests" value={enquiry.guest_count} /></dl>
        {['CONFIRMED','COMPLETED'].includes(enquiry.status) && <><button type="button" onClick={() => { setSchedule({ event_date: enquiry.event_date, event_time: enquiry.event_time, event_end_time: enquiry.event_end_time, venue_name: enquiry.venue_name, location: enquiry.location, guest_count: enquiry.guest_count }); setEditingSchedule(true); }}>Edit event details</button>
          {editingSchedule && schedule && <form className="admin-settings-grid" onSubmit={event => { event.preventDefault(); void saveSchedule(); }}><label>Date<input type="date" required value={schedule.event_date} onChange={event => setSchedule({ ...schedule, event_date: event.target.value })} /></label><label>Start time<input type="time" value={schedule.event_time || ''} onChange={event => setSchedule({ ...schedule, event_time: event.target.value || null })} /></label><label>End time<input type="time" value={schedule.event_end_time || ''} onChange={event => setSchedule({ ...schedule, event_end_time: event.target.value || null })} /></label><label>Venue<input value={schedule.venue_name || ''} onChange={event => setSchedule({ ...schedule, venue_name: event.target.value || null })} /></label><label>Location<input required value={schedule.location} onChange={event => setSchedule({ ...schedule, location: event.target.value })} /></label><label>Guests<input type="number" min="1" value={schedule.guest_count || ''} onChange={event => setSchedule({ ...schedule, guest_count: event.target.value ? Number(event.target.value) : null })} /></label><button disabled={busy}>Save event details</button><button type="button" onClick={() => setEditingSchedule(false)}>Cancel</button></form>}</>}
      </section>
      <section className="admin-panel"><h2>Preferences</h2><dl className="admin-definition-grid"><Detail label="Services" value={selectedServices.map(service => service.name).join(', ') || 'Not provided'} /><Detail label="Style" value={enquiry.custom_style || enquiry.style} /><Detail label="Colours" value={enquiry.colours} /><Detail label="Budget" value={enquiry.budget} /><Detail label="Notes" value={enquiry.notes} /></dl></section>
      {['CONFIRMED','COMPLETED','CANCELLED'].includes(enquiry.status) && <><EventCalendar enquiryId={enquiry.id} /><EventOperations key={`operations-${enquiry.id}`} enquiry={enquiry} onUpdated={setEnquiry} /></>}
      <CustomerUpdates key={enquiry.id} enquiry={enquiry} /><section className="admin-panel"><h2>Inspiration images</h2>{images.length ? <><Feedback message={imageError} error /><div className="admin-inspiration-grid">{images.map((image, index) => signedUrls[image.id] ? <button type="button" key={image.id} onClick={() => setPreview(signedUrls[image.id])} aria-label={`Open inspiration image ${index + 1}`}><img src={signedUrls[image.id]} alt={`Customer inspiration image ${index + 1}`} /></button> : <div className="admin-image-unavailable" key={image.id}>Image unavailable</div>)}</div></> : <p className="admin-empty">No inspiration images uploaded.</p>}</section>
      <section className="admin-panel"><h2>Quotation</h2>{quotation ? <><div className="admin-quote-summary"><div><strong>{quotation.quote_number}</strong><p>{formatCurrency(quotation.total)} · Created {formatEventDate(quotation.created_at)}</p><p>Valid until {formatEventDate(quotation.valid_until)}</p></div><QuotationStatusBadge status={quotation.status} /></div><Link className="admin-button secondary" to={`/admin/quotations/${quotation.id}`}>{quotation.status === 'DRAFT' ? 'Edit quotation' : 'View quotation'}</Link></> : <><p className="admin-empty">No quotation has been created for this enquiry.</p><button type="button" className="admin-button" disabled={busy} onClick={() => void makeQuotation()}>{busy ? 'Creating…' : 'Create Quotation'}</button></>}</section>
      <section className="admin-panel"><h2>Internal notes</h2><p className="admin-help">Only GiftHeaven admins can see these notes. They never appear on customer quotations.</p><Feedback message={notesError} error />{notes.length ? <div className="admin-notes">{notes.map(note => <article key={note.id}><p>{note.note}</p><small>{note.author_name || 'GiftHeaven Admin'} · {formatTimestamp(note.created_at)}</small><div className="admin-actions"><button type="button" className="admin-text-button" onClick={() => { setEditingNote(note.id); setNoteInput(note.note); }}>Edit</button><button type="button" className="admin-text-button danger-text" onClick={() => setDeleteNoteId(note.id)}>Delete</button></div></article>)}</div> : <p className="admin-empty">No internal notes yet.</p>}<label className="admin-field">{editingNote ? 'Edit internal note' : 'Add internal note'}<textarea rows={3} value={noteInput} onChange={event => setNoteInput(event.target.value)} /></label><div className="admin-actions"><button type="button" className="admin-button" disabled={notesBusy} onClick={() => void saveNote()}>{notesBusy ? 'Saving…' : editingNote ? 'Save note' : 'Add note'}</button>{editingNote && <button type="button" className="admin-button secondary" onClick={() => { setEditingNote(null); setNoteInput(''); }}>Cancel edit</button>}</div></section></div>
      <aside><section className="admin-panel"><h2>Status</h2><label className="admin-field">Enquiry status<select value={status} onChange={event => setStatus(event.target.value as EnquiryStatus)}>{enquiryStatuses.map(value => <option key={value} value={value}>{value}</option>)}</select></label><button type="button" className="admin-button" disabled={busy || status === enquiry.status} onClick={() => status === 'CANCELLED' ? setConfirmCancel(true) : status === 'COMPLETED' ? void requestCompletion() : void saveStatus()}>{busy ? 'Saving…' : 'Save status'}</button></section><section className="admin-panel"><h2>Submission</h2><dl className="admin-definition-grid"><Detail label="Submitted" value={formatDate(enquiry.created_at)} /><Detail label="Reference ID" value={enquiry.id} /></dl></section></aside></div>
    <ConfirmDialog open={confirmComplete} title="Complete this event?" description={incomplete ? `${incomplete} preparation tasks are still incomplete. Complete event anyway?` : "This will mark the event and its operations as completed."} confirmLabel="Complete event" busy={busy} danger={false} onCancel={() => setConfirmComplete(false)} onConfirm={() => void saveStatus()} />
    <ConfirmDialog open={confirmCancel} title="Cancel this enquiry?" description="This will mark the request as cancelled. You can change its status again later." confirmLabel="Mark cancelled" busy={busy} onCancel={() => setConfirmCancel(false)} onConfirm={() => void saveStatus()} />
    <ConfirmDialog open={deleteNoteId !== null} title="Delete this internal note?" description="This cannot be undone." confirmLabel="Delete note" busy={notesBusy} onCancel={() => setDeleteNoteId(null)} onConfirm={() => void removeNote()} />
    <ImageModal url={preview} alt="Customer inspiration image enlarged" onClose={() => setPreview(null)} />
  </>;
}
