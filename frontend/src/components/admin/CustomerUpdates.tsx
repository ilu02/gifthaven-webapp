import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ConfirmDialog, Feedback, formatDate } from './AdminUI';
import { customerUpdateTemplates } from '../../config/customerUpdateTemplates';
import { getTrackingAccess, regenerateTrackingToken } from '../../services/customerTrackingService';
import { createCustomerUpdate, deleteCustomerUpdate, getCustomerUpdates, sendCustomerUpdateEmail } from '../../services/customerUpdateService';
import type { CustomerUpdate, TrackingAccess } from '../../types/customerTracking';
import type { Enquiry } from '../../types/database';
import { customerUpdateShare, trackingUrl, updateTypeLabel } from '../../utils/customerCommunication';

export default function CustomerUpdates({ enquiry }: { enquiry: Enquiry }) {
  const [updates, setUpdates] = useState<CustomerUpdate[]>([]);
  const [access, setAccess] = useState<TrackingAccess | null>(null);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [type, setType] = useState('GENERAL');
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [emailBusy, setEmailBusy] = useState<string | null>(null);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<CustomerUpdate | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError(''); setUpdates([]); setAccess(null); setFormOpen(false); setMessage(''); setFeedback('');
    Promise.allSettled([getCustomerUpdates(enquiry.id), getTrackingAccess(enquiry.id)]).then(([messages, tracking]) => {
      if (!active) return;
      if (messages.status === 'fulfilled') setUpdates(messages.value);
      if (tracking.status === 'fulfilled') setAccess(tracking.value);
      if (messages.status === 'rejected' || tracking.status === 'rejected') setError('Customer communication could not be fully loaded. Check that customer tracking has been set up, then try again.');
      setLoading(false);
    });
    return () => { active = false; };
  }, [enquiry.id, attempt]);
  async function copyLink() {
    if (!access) return;
    try { await navigator.clipboard.writeText(trackingUrl(access.tracking_token)); setFeedback('Tracking link copied.'); }
    catch { setError('Unable to copy the tracking link. Please check clipboard permission and try again.'); }
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!message.trim() || busy) return;
    setBusy(true); setError(''); setFeedback('');
    try {
      const update = await createCustomerUpdate(enquiry.id, message, type);
      setUpdates(current => [update, ...current]); setMessage(''); setFormOpen(false);
      setFeedback('Customer update saved. It is visible on the tracking page. Choose a sharing method below to notify the customer.');
    } catch { setError('Unable to save customer update. Please try again.'); }
    finally { setBusy(false); }
  }
  async function rotate() {
    setBusy(true); setError(''); setFeedback('');
    try { const rotated = await regenerateTrackingToken(enquiry.id); setAccess(current => current ? { ...current, ...rotated } : current); setConfirmRotate(false); setFeedback('Tracking link regenerated. The previous link no longer works. Share the new link with the customer.'); }
    catch { setError('Unable to regenerate tracking link. Please try again.'); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!confirmDelete) return;
    setBusy(true); setError(''); setFeedback('');
    try { await deleteCustomerUpdate(confirmDelete.id); setUpdates(current => current.filter(update => update.id !== confirmDelete.id)); setConfirmDelete(null); setFeedback('Customer update deleted.'); }
    catch { setError('Unable to delete customer update. Please try again.'); }
    finally { setBusy(false); }
  }
  async function email(update: CustomerUpdate) {
    if (emailBusy) return;
    setEmailBusy(update.id); setError(''); setFeedback('');
    try { setFeedback(await sendCustomerUpdateEmail(update.id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to send customer update.'); }
    finally { setEmailBusy(null); }
  }
  function useTemplate() {
    setMessage((customerUpdateTemplates[type] ?? '').replaceAll('[Customer Name]', enquiry.customer_name).replaceAll('[Event Date]', formatDate(enquiry.event_date)));
  }
  return <section className="admin-panel" aria-labelledby="customer-updates-title"><div className="customer-update-list-heading"><h2 id="customer-updates-title">Customer Updates</h2><button className="admin-button" type="button" disabled={loading || busy} onClick={() => setFormOpen(value => !value)}>{formOpen ? 'Close form' : 'Add Customer Update'}</button></div><p className="customer-update-help">Messages saved here are visible to the customer. Keep internal notes and private business details out of these updates.</p>
    <Feedback message={feedback} /><Feedback message={error} error />{error && !loading && <button type="button" className="admin-button secondary" onClick={() => setAttempt(value => value + 1)} disabled={busy}>Reload communication</button>}
    {loading ? <p className="admin-state" role="status">Loading customer updates and tracking link…</p> : <>
    <div className="customer-tracking-tools"><p className="tracking-reference-admin">{access ? <><strong>Customer reference:</strong> {access.reference}</> : 'Customer tracking link unavailable.'}</p><div className="admin-actions"><button className="admin-button secondary" type="button" disabled={!access || busy} onClick={() => void copyLink()}>Copy Customer Tracking Link</button><button className="admin-button secondary" type="button" disabled={!access || busy} onClick={() => setConfirmRotate(true)}>Regenerate Tracking Link</button></div></div>
    {formOpen && <form className="customer-update-form" onSubmit={event => void save(event)}><label className="admin-field">Update Type<select value={type} onChange={event => setType(event.target.value)} disabled={busy}>{Object.keys(customerUpdateTemplates).map(value => <option key={value} value={value}>{updateTypeLabel(value)}</option>)}</select></label>{customerUpdateTemplates[type] && <div><button className="admin-button secondary" type="button" onClick={useTemplate} disabled={busy}>Use message template</button><p className="customer-update-help">This replaces the message below. Review and edit it before saving.</p></div>}<label className="admin-field">Message<textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={4000} required disabled={busy} aria-describedby="customer-message-help" /></label><p id="customer-message-help" className="customer-update-help">{message.length}/4,000 characters. Saving publishes the message on the customer’s tracking page. Notifications are shared separately.</p><div className="admin-actions"><button type="submit" className="admin-button" disabled={busy || !message.trim()}>{busy ? 'Saving…' : 'Save Customer Update'}</button></div></form>}
    <div className="customer-updates-list">{updates.length ? updates.map(update => {
      const share = access ? customerUpdateShare(enquiry, update.message, access.tracking_token) : null;
      return <article className="customer-update-item" key={update.id}><header><strong>{updateTypeLabel(update.update_type)}{!update.visible_to_customer && ' · Hidden from customer'}</strong><time dateTime={update.created_at}>{formatDate(update.created_at)}</time></header><p className="customer-update-message">{update.message}</p><div className="admin-actions">{share && update.visible_to_customer && <a className="admin-button secondary" href={share} target="_blank" rel="noreferrer" onClick={() => setFeedback('WhatsApp sharing opened. Review and send the message in WhatsApp; delivery is not confirmed here.')}>Share via WhatsApp ↗</a>}{enquiry.email && update.visible_to_customer && <button type="button" className="admin-button secondary" onClick={() => void email(update)} disabled={emailBusy !== null}>{emailBusy === update.id ? 'Requesting email…' : 'Send via Email'}</button>}<button type="button" className="admin-button secondary" disabled={busy} onClick={() => setConfirmDelete(update)}>Delete update</button></div></article>;
    }) : <p className="admin-empty">No customer updates yet. Add a message when you have news to share.</p>}</div></>}
    <ConfirmDialog open={confirmRotate} title="Regenerate tracking link?" description="Regenerating this link will invalidate the customer's previous tracking link." confirmLabel="Regenerate link" busy={busy} onCancel={() => setConfirmRotate(false)} onConfirm={() => void rotate()} />
    <ConfirmDialog open={Boolean(confirmDelete)} title="Delete customer update?" description="This message will be removed from the customer's tracking page. Previously shared notifications cannot be recalled." confirmLabel="Delete update" busy={busy} onCancel={() => setConfirmDelete(null)} onConfirm={() => void remove()} />
  </section>;
}
