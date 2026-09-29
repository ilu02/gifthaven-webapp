import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ConfirmDialog, Feedback } from '../../components/admin/AdminUI';
import QuotationStatusBadge from '../../components/admin/QuotationStatusBadge';
import QuotationPreview from '../../components/QuotationPreview';
import { QuotationDownload } from '../../components/QuotationPDF';
import { cancelQuotation, customerQuotationUrl, getQuotationById, saveQuotationDraft, sendQuotation } from '../../services/quotationService';
import type { AdminQuotationDetail, DraftItem, PublicQuotation } from '../../types/quotation';
import { formatCurrency, formatEventDate, formatTimestamp } from '../../utils/format';

const emptyItem = (): DraftItem => ({ description: '', quantity: 1, unit_price: 0 });
function toPreview(detail: AdminQuotationDetail, items: DraftItem[], discount: number, tax: number, note: string, terms: string, validUntil: string): PublicQuotation {
  const subtotal = items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0), 0);
  return {
    quote_number: detail.quotation.quote_number, status: detail.quotation.status, currency: 'ZMW', subtotal,
    discount_amount: discount, tax_amount: tax, total: subtotal - discount + tax, customer_note: note,
    terms, valid_until: validUntil, created_at: detail.quotation.created_at, customer_name: detail.enquiry.customer_name,
    event_type: detail.enquiry.custom_event_type || detail.enquiry.event_type, event_date: detail.enquiry.event_date,
    event_time: detail.enquiry.event_time, location: detail.enquiry.location,
    items: items.map(item => ({ ...item, line_total: Math.round(item.quantity * item.unit_price * 100) / 100 })),
  };
}
function whatsappLink(phone: string | null, name: string, event: string, url: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('0') && digits.length === 10) digits = `260${digits.slice(1)}`;
  const message = `Hi ${name}, your GiftHeaven quotation for your ${event} is ready.\n\nYou can view it here:\n${url}\n\nPlease let us know if you have any questions.`;
  return `https://wa.me/${digits.length >= 9 && digits.length <= 15 ? digits : ''}?text=${encodeURIComponent(message)}`;
}
export default function QuotationEditor() {
  const { id = '' } = useParams();
  const [detail, setDetail] = useState<AdminQuotationDetail | null>(null);
  const [items, setItems] = useState<DraftItem[]>([emptyItem()]);
  const [discount, setDiscount] = useState(0);
  const [tax, setTax] = useState(0);
  const [note, setNote] = useState('');
  const [terms, setTerms] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [confirm, setConfirm] = useState<'send' | 'cancel' | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  useEffect(() => {
    let active = true;
    getQuotationById(id).then(data => { if (!active) return; setDetail(data); setItems(data.items.length ? data.items.map(item => ({ description: item.description, quantity: item.quantity, unit_price: item.unit_price })) : [emptyItem()]); setDiscount(data.quotation.discount_amount); setTax(data.quotation.tax_amount); setNote(data.quotation.customer_note || ''); setTerms(data.quotation.terms || ''); setValidUntil(data.quotation.valid_until || ''); }).catch(() => { if (active) setError('Quotation could not be loaded.'); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id]);
  useEffect(() => { const handler = (event: BeforeUnloadEvent) => { if (dirty) event.preventDefault(); }; window.addEventListener('beforeunload', handler); return () => window.removeEventListener('beforeunload', handler); }, [dirty]);
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0), 0), [items]);
  const draft = detail?.quotation.status === 'DRAFT';
  const token = detail?.quotation.public_token;
  const shareable = !!token && detail?.quotation.status !== 'DRAFT' && detail?.quotation.status !== 'CANCELLED';
  const url = shareable ? customerQuotationUrl(token) : '';
  const preview = detail ? toPreview(detail, draft ? items : detail.items, draft ? discount : detail.quotation.discount_amount, draft ? tax : detail.quotation.tax_amount, draft ? note : detail.quotation.customer_note || '', draft ? terms : detail.quotation.terms || '', draft ? validUntil : detail.quotation.valid_until || '') : null;
  function setItem(index: number, patch: Partial<DraftItem>) { setItems(current => current.map((item, i) => i === index ? { ...item, ...patch } : item)); setDirty(true); }
  async function refresh() { const fresh = await getQuotationById(id); setDetail(fresh); setItems(fresh.items.map(item => ({ description: item.description, quantity: item.quantity, unit_price: item.unit_price }))); setDirty(false); }
  async function save() {
    if (!detail) return;
    setError(''); setMessage('');
    if (items.some(item => !item.description.trim() || !Number.isFinite(item.quantity) || item.quantity <= 0 || !Number.isFinite(item.unit_price) || item.unit_price < 0)) { setError('Add a description and valid quantity and price for each item.'); return; }
    if (discount < 0 || tax < 0 || subtotal - discount + tax < 0) { setError('Check the discount, tax and total.'); return; }
    setBusy(true);
    try { await saveQuotationDraft(id, { items, discount_amount: discount, tax_amount: tax, customer_note: note, terms, valid_until: validUntil }); await refresh(); setMessage('Draft saved. Totals were confirmed by the database.'); }
    catch { setError('Unable to save quotation. Check the amounts and try again.'); }
    finally { setBusy(false); }
  }
  async function changeStatus() {
    if (!confirm || !detail) return;
    setBusy(true); setError(''); setMessage('');
    try { if (confirm === 'send') { await sendQuotation(id); setMessage('Quotation is ready to share. Copy the secure link or open WhatsApp below.'); } else { await cancelQuotation(id); setMessage('Quotation cancelled.'); } await refresh(); setConfirm(null); }
    catch { setError(confirm === 'send' ? 'Unable to send quotation. Save the draft, add at least one item and check the expiry date.' : 'Unable to cancel quotation.'); }
    finally { setBusy(false); }
  }
  async function copyLink() { try { await navigator.clipboard.writeText(url); setMessage('Quotation link copied.'); setError(''); } catch { setError('Could not copy the link. Select and copy it below.'); } }
  if (loading) return <div className="admin-state" role="status">Loading quotation…</div>;
  if (!detail || !preview) return <><Feedback message={error || 'Quotation not found.'} error /><Link to="/admin/quotations">← Quotations</Link></>;
  const { quotation, enquiry } = detail;
  return <><div className="admin-page-heading"><div><Link className="admin-back-link" to="/admin/quotations">← Quotations</Link><p className="admin-kicker">Prepared for {enquiry.customer_name}</p><h1>{quotation.quote_number}</h1><p>{formatEventDate(enquiry.event_date)} · {enquiry.custom_event_type || enquiry.event_type}</p></div><QuotationStatusBadge status={quotation.status} /></div>
    <Feedback message={message} /><Feedback message={error} error />
    <div className="admin-detail-grid"><div><section className="admin-panel"><h2>Quotation items</h2>{draft ? <><p className="admin-help">Prices are entered by GiftHeaven. Save the draft before sending; saved totals are calculated by the database.</p><div className="quote-editor-items">{items.map((item, index) => <div className="quote-editor-item" key={index}><label>Description<input value={item.description} onChange={event => setItem(index, { description: event.target.value })} placeholder="e.g. Backdrop setup" /></label><label>Quantity<input type="number" min="0.01" step="0.01" value={item.quantity} onChange={event => setItem(index, { quantity: Number(event.target.value) })} /></label><label>Unit price (K)<input type="number" min="0" step="0.01" value={item.unit_price} onChange={event => setItem(index, { unit_price: Number(event.target.value) })} /></label><div><span>Line total</span><strong>{formatCurrency(item.quantity * item.unit_price)}</strong></div><button type="button" className="admin-text-button danger-text" aria-label={`Remove item ${index + 1}`} onClick={() => { setItems(current => current.filter((_, i) => i !== index)); setDirty(true); }}>Remove</button></div>)}</div><button type="button" className="admin-button secondary" onClick={() => { setItems(current => [...current, emptyItem()]); setDirty(true); }}>Add item</button></> : <QuotationPreview quote={preview} />}</section>
      {draft && <section className="admin-panel admin-form"><h2>Finishing details</h2><div className="quote-money-inputs"><label>Discount (K)<input type="number" min="0" step="0.01" value={discount} onChange={event => { setDiscount(Number(event.target.value)); setDirty(true); }} /></label><label>Tax amount (K)<input type="number" min="0" step="0.01" value={tax} onChange={event => { setTax(Number(event.target.value)); setDirty(true); }} /></label></div><label>Valid until<input type="date" value={validUntil} onChange={event => { setValidUntil(event.target.value); setDirty(true); }} /></label><label>Customer note<textarea rows={3} value={note} onChange={event => { setNote(event.target.value); setDirty(true); }} placeholder="Optional note visible to the customer" /></label><label>Terms & conditions<textarea rows={4} value={terms} onChange={event => { setTerms(event.target.value); setDirty(true); }} placeholder="Add owner-approved terms. Leave blank until approved." /></label><div className="quote-total-summary"><p>Subtotal <strong>{formatCurrency(subtotal)}</strong></p><p>Discount <strong>−{formatCurrency(discount)}</strong></p><p>Tax <strong>{formatCurrency(tax)}</strong></p><p>Total <strong>{formatCurrency(subtotal - discount + tax)}</strong></p></div><div className="admin-actions"><button className="admin-button" type="button" disabled={busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save Draft'}</button><button type="button" className="admin-button secondary" onClick={() => setShowPreview(value => !value)}>{showPreview ? 'Hide preview' : 'Preview'}</button></div></section>}
      {draft && showPreview && <QuotationPreview quote={preview} />}
      <section className="admin-panel"><h2>Status history</h2><ol className="quote-history">{detail.history.map(entry => <li key={entry.id}><QuotationStatusBadge status={entry.new_status} /><span>{entry.change_source.toLowerCase()} · {formatTimestamp(entry.created_at)}</span></li>)}</ol></section></div>
      <aside><section className="admin-panel"><h2>Actions</h2><p className="admin-help">Event: <Link to={`/admin/enquiries/${enquiry.id}`}>{enquiry.customer_name}'s enquiry →</Link></p><div className="quote-side-actions">{draft && <button type="button" className="admin-button" disabled={busy || dirty} title={dirty ? 'Save the draft first' : undefined} onClick={() => setConfirm('send')}>Send Quotation</button>}<QuotationDownload quote={preview} />{shareable && <><a className="admin-button secondary" target="_blank" rel="noreferrer" href={whatsappLink(enquiry.whatsapp || enquiry.phone, enquiry.customer_name, enquiry.custom_event_type || enquiry.event_type, url)}>Share on WhatsApp</a><button type="button" className="admin-button secondary" onClick={() => void copyLink()}>Copy Customer Link</button><label className="admin-field">Secure customer link<input readOnly value={url} onFocus={event => event.target.select()} /></label></>}{quotation.status !== 'CANCELLED' && quotation.status !== 'ACCEPTED' && <button type="button" className="admin-button danger" disabled={busy} onClick={() => setConfirm('cancel')}>Cancel Quotation</button>}</div></section><section className="admin-panel"><h2>Tracking</h2><dl className="admin-definition-grid"><div className="admin-detail"><dt>Sent</dt><dd>{formatTimestamp(quotation.sent_at)}</dd></div><div className="admin-detail"><dt>Viewed</dt><dd>{formatTimestamp(quotation.viewed_at)}</dd></div><div className="admin-detail"><dt>Accepted</dt><dd>{formatTimestamp(quotation.accepted_at)}</dd></div><div className="admin-detail"><dt>Declined</dt><dd>{formatTimestamp(quotation.declined_at)}</dd></div></dl></section></aside></div>
    <ConfirmDialog open={confirm !== null} title={confirm === 'send' ? 'Make this quotation ready to share?' : 'Cancel this quotation?'} description={confirm === 'send' ? 'A secure customer link will be created. You will still need to share it with the customer.' : 'This quotation link will no longer accept a customer response.'} confirmLabel={confirm === 'send' ? 'Send Quotation' : 'Cancel Quotation'} busy={busy} danger={confirm === 'cancel'} onCancel={() => setConfirm(null)} onConfirm={() => void changeStatus()} />
  </>;
}
